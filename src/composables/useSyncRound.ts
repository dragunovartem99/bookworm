import type { Ref } from "vue";

import { mergeStudies } from "../lib/merge";
import { downloadMissingStudies } from "../lib/study-downloads";
import { pushServerSync, SyncApiError } from "../lib/sync-api";
import { runSyncEngine } from "../lib/sync-engine";
import type { PersistedState, Study } from "../lib/types";
import { activeUserId, commitLocalEdit, loadOutboxForUser } from "../lib/user-storage";

type Options = {
	state: Ref<PersistedState>;
	sessionToken: Ref<string>;
	cursor: Ref<number>;
	epoch: Ref<string | undefined>;
	pendingStudyIds: Ref<string[]>;
	accessToken: Ref<string>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	onPersistMeta: (meta: { cursor: number; epoch?: string; pendingStudyIds: string[] }) => void;
	onUnauthorized: () => void;
};

export async function runProgressSyncRound(options: Options): Promise<boolean> {
	const roundToken = options.sessionToken.value;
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
			getCurrent: () => ({
				state: options.state.value,
				outbox: loadOutboxForUser(activeUserId()),
			}),
			applyRound: (next) => {
				options.state.value = next.state;
				commitLocalEdit({ edit: () => next });
				if (!next.state.studies.some((s) => s.id === options.activeStudyId.value)) {
					const first = next.state.studies[0];
					options.activeStudyId.value = first?.id ?? "";
					options.selectedChapterId.value = first?.chapters[0]?.id ?? "";
				}
			},
			push: pushServerSync,
		});
		if (options.sessionToken.value !== roundToken) return false;

		cursor = result.cursor;
		epoch = result.epoch;
		for (const id of result.removeIds) pendingDownloads.delete(id);
		for (const id of result.fetchIds) pendingDownloads.add(id);
		const toDownload = [...pendingDownloads].filter(
			(id) => !options.state.value.studies.some((s) => s.id === id)
		);
		persistMeta([...pendingDownloads]);

		const { failedIds } = await downloadMissingStudies({
			ids: toDownload,
			accessToken: options.accessToken.value,
			onDownloaded: (study: Study) => {
				if (options.sessionToken.value !== roundToken) return;
				commitLocalEdit({
					edit: ({ state, outbox }) => {
						if (outbox.studies[study.id]?.deleted) return { state, outbox };
						const prev = state.studies.find((s) => s.id === study.id);
						const merged = prev
							? mergeStudies({ previous: prev, incoming: study })
							: study;
						const studies = prev
							? state.studies.map((s) => (s.id === merged.id ? merged : s))
							: [...state.studies, merged];
						return { state: { ...state, studies }, outbox };
					},
				});
			},
		});
		if (options.sessionToken.value !== roundToken) return false;
		persistMeta(failedIds);
		return true;
	} catch (caught) {
		if (caught instanceof SyncApiError && caught.status === 401) options.onUnauthorized();
		return false;
	}
}
