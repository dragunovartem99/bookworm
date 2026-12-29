import { onScopeDispose, ref, watch } from "vue";

import type { SyncRoundOptions } from "../lib/sync-round-apply";
import { createSyncRunner } from "../lib/sync-runner";
import type { SyncStatus } from "../lib/sync-types";
import { onLocalLibraryEdit } from "../lib/user-storage";
import { runProgressSyncRound } from "./useSyncRound";

export type { SyncStatus } from "../lib/sync-types";

export function useProgressSync(options: SyncRoundOptions) {
	const status = ref<SyncStatus>("synced");
	const error = ref("");
	const lastSyncedAt = ref<number>(0);
	const runner = createSyncRunner({
		getIdentity: () => ({
			userId: options.userId.value,
			sessionToken: options.sessionToken.value,
		}),
		runRound: () => runProgressSyncRound(options),
		onStatus: (value) => (status.value = value),
		onError: (value) => (error.value = value),
		onSynced: (value) => (lastSyncedAt.value = value),
	});

	watch(options.sessionToken, () => runner.sessionChanged());

	const unsubscribe = onLocalLibraryEdit((userId) => {
		if (userId === options.userId.value) runner.scheduleSync();
	});
	onScopeDispose(() => {
		unsubscribe();
		runner.dispose();
	});

	return {
		status,
		error,
		lastSyncedAt,
		syncNow: runner.syncNow,
		scheduleSync: runner.scheduleSync,
	};
}
