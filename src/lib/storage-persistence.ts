import type { LocalBatch, LocalStateRecord } from "./local-db";
import type { StoredSync } from "./sync-types";
import type { PersistedState } from "./types";

type Writer = (batch: LocalBatch) => Promise<void>;
type PendingState = { userId: string | null; state: PersistedState };

const DEBOUNCE_MS = 150;

let writer: Writer | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();
const pendingStates = new Map<string, PendingState>();
const pendingSyncs = new Map<string, StoredSync | null>();
const pendingMeta = new Map<string, unknown>();

function scheduleFlush() {
	if (!writer || timer) return;
	timer = setTimeout(() => {
		timer = undefined;
		void flushLocalPersistence().catch((err: unknown) => {
			console.error("Failed to persist Bookworm data to IndexedDB", err);
		});
	}, DEBOUNCE_MS);
}

export function setPersistenceWriter(next: Writer | null): void {
	writer = next;
	if (!writer && timer) {
		clearTimeout(timer);
		timer = undefined;
	}
}

export function scheduleStatePersistence(
	key: string,
	userId: string | null,
	state: PersistedState
): void {
	pendingStates.set(key, { userId, state });
	scheduleFlush();
}

export function scheduleSyncPersistence(userId: string, record: StoredSync | null): void {
	pendingSyncs.set(userId, record);
	scheduleFlush();
}

export function scheduleMetaPersistence(key: string, value: unknown): void {
	pendingMeta.set(key, value);
	scheduleFlush();
}

async function writePendingBatch(): Promise<void> {
	if (!writer) return;
	if (pendingStates.size === 0 && pendingSyncs.size === 0 && pendingMeta.size === 0) return;

	const statesBatch = new Map(pendingStates);
	const syncsBatch = new Map(pendingSyncs);
	const metaBatch = new Map(pendingMeta);
	pendingStates.clear();
	pendingSyncs.clear();
	pendingMeta.clear();

	const putStates: LocalStateRecord[] = [...statesBatch].map(([key, value]) => ({
		key,
		state: JSON.parse(JSON.stringify(value.state)) as PersistedState,
	}));
	const putSyncs: StoredSync[] = [];
	const deleteSyncIds: string[] = [];
	for (const [userId, record] of syncsBatch) {
		// Mirror records come from Vue refs (nested Proxy objects): IndexedDB
		// structured clone rejects Proxy and would drop session + cursor writes.
		if (record) putSyncs.push(JSON.parse(JSON.stringify(record)) as StoredSync);
		else deleteSyncIds.push(userId);
	}

	try {
		await writer({ putStates, putSyncs, deleteSyncIds, putMeta: [...metaBatch] });
	} catch (error) {
		for (const [key, value] of statesBatch) {
			if (!pendingStates.has(key)) pendingStates.set(key, value);
		}
		for (const [userId, record] of syncsBatch) {
			if (!pendingSyncs.has(userId)) pendingSyncs.set(userId, record);
		}
		for (const [key, value] of metaBatch) {
			if (!pendingMeta.has(key)) pendingMeta.set(key, value);
		}
		throw error;
	}
}

export function flushLocalPersistence(): Promise<void> {
	if (timer) {
		clearTimeout(timer);
		timer = undefined;
	}
	// A failed batch restores its pending entries and must not poison later flushes.
	const next = chain.catch(() => {}).then(writePendingBatch);
	chain = next;
	return next;
}

export function resetPersistenceQueue(): void {
	if (timer) clearTimeout(timer);
	timer = undefined;
	pendingStates.clear();
	pendingSyncs.clear();
	pendingMeta.clear();
	writer = null;
	chain = Promise.resolve();
}
