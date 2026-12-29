import { onScopeDispose, ref, watch } from "vue";

import type { SyncRoundOptions } from "../lib/sync-round-apply";
import { createTimer } from "../lib/timer";
import { onLocalLibraryEdit } from "../lib/user-storage";
import { runProgressSyncRound } from "./useSyncRound";

export type SyncStatus = "syncing" | "synced" | "offline";

export function useProgressSync(options: SyncRoundOptions) {
	const status = ref<SyncStatus>("synced");
	const error = ref("");
	const lastSyncedAt = ref<number>(0);
	const retryTimer = createTimer();
	const debounceTimer = createTimer();
	let running: Promise<void> | null = null;
	let queued = false;
	let failures = 0;

	async function drain(): Promise<void> {
		let ok = true;
		let lastError: string | undefined;
		let retryAfterMs: number | undefined;
		try {
			let hasMore = false;
			do {
				queued = false;
				const roundUserId = options.userId.value;
				const roundToken = options.sessionToken.value;
				const round = await runProgressSyncRound(options);
				const switched =
					options.userId.value !== roundUserId ||
					options.sessionToken.value !== roundToken;
				ok = switched || round.ok;
				lastError = switched ? undefined : round.error;
				retryAfterMs = switched ? undefined : round.retryAfterMs;
				if (!ok) break;
				hasMore = switched || round.hasMore;
			} while ((queued || hasMore) && options.sessionToken.value);
		} finally {
			const signedIn = Boolean(options.sessionToken.value && options.userId.value);
			status.value = ok || !signedIn ? "synced" : "offline";
			error.value = signedIn && !ok ? (lastError ?? "") : "";
			retryTimer.clear();
			if (ok && signedIn) {
				lastSyncedAt.value = Date.now();
				failures = 0;
				if (retryAfterMs !== undefined) {
					retryTimer.set(() => void syncNow(), Math.max(1_000, retryAfterMs));
				}
			} else if (signedIn) {
				failures += 1;
				const delayMs = Math.min(60_000, 5_000 * 2 ** Math.min(failures - 1, 4));
				retryTimer.set(() => void syncNow(), delayMs);
			}
			running = null;
		}
	}

	function syncNow(): Promise<void> {
		if (!options.sessionToken.value || !options.userId.value) return Promise.resolve();
		if (running) {
			queued = true;
			return running;
		}
		retryTimer.clear();
		status.value = "syncing";
		queued = true;
		running = drain();
		return running;
	}

	function scheduleSync() {
		if (!options.sessionToken.value || !options.userId.value) return;
		debounceTimer.set(() => void syncNow(), 1500);
	}

	watch(options.sessionToken, (token) => {
		retryTimer.clear();
		failures = 0;
		error.value = "";
		if (token) return;
		queued = false;
		debounceTimer.clear();
	});

	const unsubscribe = onLocalLibraryEdit((userId) => {
		if (userId === options.userId.value) scheduleSync();
	});
	onScopeDispose(() => {
		unsubscribe();
		debounceTimer.clear();
		retryTimer.clear();
	});

	return { status, error, lastSyncedAt, syncNow, scheduleSync };
}
