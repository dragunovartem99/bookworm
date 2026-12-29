import type { Ref } from "vue";

import { SyncApiError, pushServerSync } from "../lib/sync-api";
import { downloadMissingStudies, upsertStudyInList } from "../lib/sync-apply";
import { runSyncBatch } from "../lib/sync-batch";
import { mergeSyncState } from "../lib/sync-state-merge";
import type { SyncMirror } from "../lib/sync-types";
import type { PersistedState } from "../lib/types";

type Options = {
	state: Ref<PersistedState>;
	sessionToken: Ref<string>;
	mirror: Ref<SyncMirror>;
	accessToken: Ref<string>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	onMirror: (next: SyncMirror) => void;
	onUnauthorized: () => void;
	isApplyingRemote: () => boolean;
	setApplyingRemote: (value: boolean) => void;
};

export async function runProgressSyncRound(
	options: Options,
	retryMissing: boolean
): Promise<boolean> {
	const roundToken = options.sessionToken.value;
	try {
		const result = await runSyncBatch({
			sessionToken: roundToken,
			progress: options.state.value.progress,
			studies: options.state.value.studies,
			stats: options.state.value.stats,
			mirror: options.mirror.value,
			retryMissing,
			push: pushServerSync,
		});
		if (options.sessionToken.value !== roundToken) return false;
		options.onMirror(result.mirror);
		options.setApplyingRemote(true);
		try {
			const merged = mergeSyncState({
				state: options.state.value,
				progress: result.progress,
				removeIds: result.removeIds,
				stats: result.stats,
			});
			options.state.value = merged.next;
			if (merged.activeStudyRemoved) {
				const first = merged.next.studies[0];
				options.activeStudyId.value = first?.id ?? "";
				options.selectedChapterId.value = first?.chapters[0]?.id ?? "";
			}
			const ids = result.fetchIds.filter((id) => !result.removeIds.includes(id));
			await downloadMissingStudies({
				ids,
				accessToken: options.accessToken.value,
				onDownloaded: (study) => {
					if (options.sessionToken.value !== roundToken) return;
					const value = options.state.value;
					options.state.value = {
						...value,
						studies: upsertStudyInList({ studies: value.studies, incoming: study }),
					};
				},
			});
		} finally {
			options.setApplyingRemote(false);
		}
		return true;
	} catch (caught) {
		if (caught instanceof SyncApiError && caught.status === 401) options.onUnauthorized();
		return false;
	}
}
