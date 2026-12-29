import { ref } from "vue";
import type { Ref } from "vue";

import type { SyncMirror } from "../lib/sync-types";
import type { PersistedState } from "../lib/types";
import { runProgressSyncRound } from "./useSyncRound";

export type SyncStatus = "syncing" | "synced" | "offline";

export function useProgressSync(options: {
	state: Ref<PersistedState>;
	sessionToken: Ref<string>;
	mirror: Ref<SyncMirror>;
	accessToken: Ref<string>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	onMirror: (next: SyncMirror) => void;
	onUnauthorized: () => void;
}) {
	const status = ref<SyncStatus>("synced");
	const lastSyncedAt = ref<number>(0);
	let applyingRemote = false;
	let running: Promise<void> | null = null;
	let queued = false;
	let retryQueued = false;
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	const roundOptions = {
		...options,
		isApplyingRemote: () => applyingRemote,
		setApplyingRemote: (value: boolean) => {
			applyingRemote = value;
		},
	};

	async function drain(): Promise<void> {
		const retry = retryQueued;
		retryQueued = false;
		const ok = await runProgressSyncRound(roundOptions, retry);
		if (!options.sessionToken.value || !queued) {
			status.value = ok || !options.sessionToken.value ? "synced" : "offline";
			if (ok) lastSyncedAt.value = Date.now();
			running = null;
			return;
		}
		queued = false;
		await drain();
	}

	function syncNow({ retryMissing = false }: { retryMissing?: boolean } = {}): Promise<void> {
		if (!options.sessionToken.value) return Promise.resolve();
		if (retryMissing) retryQueued = true;
		queued = running !== null;
		if (running) return running;

		status.value = "syncing";
		running = drain();
		return running;
	}

	function scheduleSync() {
		if (applyingRemote || !options.sessionToken.value) return;
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => void syncNow(), 3000);
	}

	return { status, lastSyncedAt, syncNow, scheduleSync };
}
