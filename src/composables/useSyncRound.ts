import { i18n } from "../i18n";
import { forgetStudyRetry, retryMissingStudyDownloads } from "../lib/study-download-retry";
import { pushServerSync, SyncApiError } from "../lib/sync-api";
import { runSyncEngine } from "../lib/sync-engine";
import { mergeDownloadedStudy } from "../lib/sync-round-apply";
import type { SyncRoundOptions } from "../lib/sync-round-apply";
import type { RemoteStudy } from "../lib/sync-types";
import {
	activeUserId,
	commitSyncState,
	loadOutboxForUser,
	loadStateForUser,
} from "../lib/user-storage";

export type SyncRoundResult = {
	ok: boolean;
	hasMore: boolean;
	error?: string;
	retryAfterMs?: number;
};

export async function runProgressSyncRound(options: SyncRoundOptions): Promise<SyncRoundResult> {
	const userId = options.userId.value;
	const roundToken = options.sessionToken.value;
	if (!userId || !roundToken) return { ok: false, hasMore: false };
	const isCurrent = () =>
		options.userId.value === userId && options.sessionToken.value === roundToken;

	const pendingMeta = new Map<string, RemoteStudy>(
		options.pendingStudies.value.map((meta) => [meta.studyId, meta])
	);
	let cursor = options.cursor.value;
	let epoch = options.epoch.value;
	const persistMeta = () =>
		options.onPersistMeta({
			cursor,
			...(epoch ? { epoch } : {}),
			pendingStudies: [...pendingMeta.values()],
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
		for (const study of result.fetchStudies) {
			pendingMeta.set(study.studyId, study);
		}
		for (const id of result.removeIds) {
			pendingMeta.delete(id);
			forgetStudyRetry(userId, id);
		}

		const loadedIds = new Set(loadStateForUser(userId).studies.map((s) => s.id));
		const toDownload = [...pendingMeta.keys()].filter((id) => !loadedIds.has(id));
		persistMeta();

		const download = await retryMissingStudyDownloads({
			userId,
			ids: toDownload,
			accessToken: options.accessToken.value,
			isCurrent,
			onDownloaded: (study) => {
				const meta = pendingMeta.get(study.id);
				pendingMeta.delete(study.id);
				mergeDownloadedStudy(userId, study, meta);
			},
		});
		if (!isCurrent()) return { ok: false, hasMore: false };
		persistMeta();
		return {
			ok: true,
			hasMore: result.hasMore,
			...(download.retryDelayMs === undefined ? {} : { retryAfterMs: download.retryDelayMs }),
		};
	} catch (caught) {
		if (!isCurrent()) return { ok: false, hasMore: false };
		if (caught instanceof SyncApiError && caught.status === 401) options.onUnauthorized();
		const message =
			caught instanceof Error ? caught.message : i18n.global.t("errors.syncNetwork");
		return { ok: false, hasMore: false, error: message };
	}
}
