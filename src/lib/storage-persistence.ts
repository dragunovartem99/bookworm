import type { LocalBatch, LocalStateRecord } from "./local-db";
import type { Outbox } from "./outbox";
import type { StoredSync } from "./sync-types";
import type { PersistedState } from "./types";

type Writer = (batch: LocalBatch) => Promise<void>;
type PendingState = { userId: string | null; state: PersistedState; outbox: Outbox };

const DEBOUNCE_MS = 150;
const protectedKeys = new Set<string>();

let writer: Writer | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();
const pendingStates = new Map<string, PendingState>();
const pendingSyncs = new Map<string, StoredSync | null>();
const pendingMeta = new Map<string, unknown>();

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const restore = <K, V>(batch: Map<K, V>, pending: Map<K, V>) => {
	for (const [k, v] of batch) if (!pending.has(k)) pending.set(k, v);
};

function scheduleFlush() {
	if (!writer || timer) return;
	timer = setTimeout(() => {
		timer = undefined;
		void flushLocalPersistence().catch((err: unknown) => {
			console.error("Failed to persist Bookworm data to IndexedDB", err);
		});
	}, DEBOUNCE_MS);
}

export function protectStateKey(key: string): void {
	protectedKeys.add(key);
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
	state: PersistedState,
	outbox: Outbox
): void {
	pendingStates.set(key, { userId, state, outbox });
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

	const putStates: LocalStateRecord[] = [...statesBatch]
		.filter(([key]) => !protectedKeys.has(key))
		.map(([key, value]) => clone({ key, state: value.state, outbox: value.outbox }));
	const putSyncs = [...syncsBatch.values()].filter((r): r is StoredSync => r !== null).map(clone);
	const deleteSyncIds = [...syncsBatch].filter(([, r]) => r === null).map(([id]) => id);

	try {
		await writer({ putStates, putSyncs, deleteSyncIds, putMeta: [...metaBatch] });
	} catch (error) {
		const statesRestored = new Map([...statesBatch].filter(([key]) => !protectedKeys.has(key)));
		restore(statesRestored, pendingStates);
		restore(syncsBatch, pendingSyncs);
		restore(metaBatch, pendingMeta);
		throw error;
	}
}

export function flushLocalPersistence(): Promise<void> {
	if (timer) clearTimeout(timer);
	timer = undefined;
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
	protectedKeys.clear();
	writer = null;
	chain = Promise.resolve();
}
