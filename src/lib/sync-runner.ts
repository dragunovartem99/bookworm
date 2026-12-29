import type { SyncRoundResult, SyncStatus } from "./sync-types";
import { createTimer } from "./timer";

export type SyncRunnerOptions = {
	getIdentity: () => { userId: string | null; sessionToken: string };
	runRound: () => Promise<SyncRoundResult>;
	onStatus: (status: SyncStatus) => void;
	onError: (error: string) => void;
	onSynced: (timestamp: number) => void;
	createTimer?: typeof createTimer;
	now?: () => number;
};

export function createSyncRunner(options: SyncRunnerOptions) {
	const timerFactory = options.createTimer ?? createTimer;
	const retryTimer = timerFactory();
	const debounceTimer = timerFactory();
	const now = options.now ?? Date.now;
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
				const previous = { ...options.getIdentity() };
				const round = await options.runRound();
				const current = options.getIdentity();
				const switched =
					current.userId !== previous.userId ||
					current.sessionToken !== previous.sessionToken;
				ok = switched || round.ok;
				lastError = switched ? undefined : round.error;
				retryAfterMs = switched ? undefined : round.retryAfterMs;
				if (!ok) break;
				hasMore = switched || round.hasMore;
			} while ((queued || hasMore) && options.getIdentity().sessionToken);
		} finally {
			const { userId, sessionToken } = options.getIdentity();
			const signedIn = Boolean(sessionToken && userId);
			options.onStatus(ok || !signedIn ? "synced" : "offline");
			options.onError(signedIn && !ok ? (lastError ?? "") : "");
			retryTimer.clear();
			if (ok && signedIn) {
				options.onSynced(now());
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
		const { userId, sessionToken } = options.getIdentity();
		if (!sessionToken || !userId) return Promise.resolve();
		if (running) {
			queued = true;
			return running;
		}
		retryTimer.clear();
		options.onStatus("syncing");
		queued = true;
		running = drain();
		return running;
	}

	function scheduleSync() {
		const { userId, sessionToken } = options.getIdentity();
		if (!sessionToken || !userId) return;
		debounceTimer.set(() => void syncNow(), 1500);
	}

	function sessionChanged() {
		retryTimer.clear();
		failures = 0;
		options.onError("");
		if (options.getIdentity().sessionToken) return;
		queued = false;
		debounceTimer.clear();
	}

	return {
		syncNow,
		scheduleSync,
		sessionChanged,
		dispose() {
			debounceTimer.clear();
			retryTimer.clear();
		},
	};
}
