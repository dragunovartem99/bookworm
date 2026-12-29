import { ref } from "vue";
import type { Ref } from "vue";

import type { PersistedState } from "../lib/types";
import { runProgressSyncRound } from "./useSyncRound";

export type SyncStatus = "syncing" | "synced" | "offline";

export function useProgressSync(options: {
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
}) {
	const status = ref<SyncStatus>("synced");
	const lastSyncedAt = ref<number>(0);
	let running: Promise<void> | null = null;
	let queued = false;
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	async function drain(): Promise<void> {
		let ok = true;
		while (queued && options.sessionToken.value) {
			queued = false;
			ok = await runProgressSyncRound(options);
		}
		status.value = !options.sessionToken.value || ok ? "synced" : "offline";
		if (ok && options.sessionToken.value) lastSyncedAt.value = Date.now();
		running = null;
	}

	function syncNow(): Promise<void> {
		if (!options.sessionToken.value) return Promise.resolve();
		if (running) {
			queued = true;
			return running;
		}
		status.value = "syncing";
		queued = true;
		running = drain();
		return running;
	}

	function scheduleSync() {
		if (!options.sessionToken.value) return;
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => void syncNow(), 3000);
	}

	return { status, lastSyncedAt, syncNow, scheduleSync };
}
