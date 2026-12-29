import { i18n } from "../i18n";
import { forgetStudyRetry, retryMissingStudyDownloads } from "../lib/study-download-retry";
import { pushServerSync, SyncApiError } from "../lib/sync-api";
import { runSyncEngine } from "../lib/sync-engine";
import { mergeDownloadedStudy } from "../lib/sync-round-apply";
import type { SyncRoundOptions } from "../lib/sync-round-apply";
import {
	activeUserId,
	commitSyncState,
	loadOutboxForUser,
	loadStateForUser,
} from "../lib/user-storage";

export type SyncRoundResult = { ok: boolean; hasMore: boolean; error?: string };

export async function runProgressSyncRound(options: SyncRoundOptions): Promise<SyncRoundResult> {
	const userId = options.userId.value;
	const roundToken = options.sessionToken.value;
	if (!userId || !roundToken) return { ok: false, hasMore: false };
	const isCurrent = () =>
		options.userId.value === userId && options.sessionToken.value === roundToken;

	const pendingDownloads = new Set(options.pendingStudyIds.value);
	let cursor = options.cursor.value;
	let epoch = options.epoch.value;
	const persistMeta = (pending: string[]) =>
		options.onPersistMeta({
			cursor,
			...(epoch ? { epoch } : {}),
			pendingStudyIds: pending,
		});

	try {
		const result = await runSyncEngine({
			sessionToken: roundToken,
			cursor,
			...(epoch ? { epoch } : {}),
			isActive: isCurrent,
			getCurrent: () => ({
				state: loadStateForUser(userId),
				outbox: loadOutboxForUser(userId),
			}),
			applyRound: (next) => {
				commitSyncState(userId, next);
				const missingActive = !next.state.studies.some(
					(s) => s.id === options.activeStudyId.value
				);
				if (activeUserId() === userId && missingActive) {
					const first = next.state.studies[0];
					options.activeStudyId.value = first?.id ?? "";
					options.selectedChapterId.value = first?.chapters[0]?.id ?? "";
				}
			},
			push: pushServerSync,
		});
		if (result.cancelled || !isCurrent()) return { ok: false, hasMore: false };

		cursor = result.cursor;
		epoch = result.epoch;
		for (const id of result.removeIds) {
			pendingDownloads.delete(id);
			forgetStudyRetry(userId, id);
		}
		for (const id of result.fetchIds) pendingDownloads.add(id);
		persistMeta([...pendingDownloads]);

		const metaById = new Map(result.fetchStudies.map((meta) => [meta.studyId, meta]));
		await retryMissingStudyDownloads({
			userId,
			ids: [...pendingDownloads].filter(
				(id) => !loadStateForUser(userId).studies.some((s) => s.id === id)
			),
			accessToken: options.accessToken.value,
			isCurrent,
			onDownloaded: (study) => {
				pendingDownloads.delete(study.id);
				mergeDownloadedStudy(userId, study, metaById.get(study.id));
			},
		});
		if (!isCurrent()) return { ok: false, hasMore: false };
		persistMeta([...pendingDownloads]);
		return { ok: true, hasMore: result.hasMore };
	} catch (caught) {
		if (!isCurrent()) return { ok: false, hasMore: false };
		if (caught instanceof SyncApiError && caught.status === 401) options.onUnauthorized();
		const message =
			caught instanceof Error ? caught.message : i18n.global.t("errors.syncNetwork");
		return { ok: false, hasMore: false, error: message };
	}
}
