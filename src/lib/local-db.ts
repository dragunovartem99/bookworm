import { txComplete } from "./idb";
import type { Outbox } from "./outbox";
import type { StoredSync } from "./sync-types";
import type { PersistedState } from "./types";

export const DB_NAME = "bookworm";
export const DB_VERSION = 1;

const STORE_STATES = "states";
const STORE_SYNC = "sync";
const STORE_META = "meta";
const STORE_BACKUPS = "backups";
const ALL_STORES = [STORE_STATES, STORE_SYNC, STORE_META, STORE_BACKUPS];

export type LocalStateRecord = {
	key: string;
	state: PersistedState;
	outbox?: Outbox;
};

export type BackupRecord = {
	id: string;
	originalKey: string;
	raw: string;
	reason: string;
	savedAt: string;
};

export type LocalDbSnapshot = {
	states: LocalStateRecord[];
	syncs: StoredSync[];
	meta: Map<string, unknown>;
};

export type LocalBatch = {
	putStates?: LocalStateRecord[];
	putSyncs?: StoredSync[];
	deleteSyncIds?: string[];
	putMeta?: Array<[string, unknown]>;
	putBackups?: BackupRecord[];
};

export function openLocalDatabase(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		if (typeof indexedDB === "undefined") {
			reject(new Error("IndexedDB is unavailable"));
			return;
		}
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.addEventListener("upgradeneeded", () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(STORE_STATES))
				db.createObjectStore(STORE_STATES, { keyPath: "key" });
			if (!db.objectStoreNames.contains(STORE_SYNC)) db.createObjectStore(STORE_SYNC);
			if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
			if (!db.objectStoreNames.contains(STORE_BACKUPS))
				db.createObjectStore(STORE_BACKUPS, { keyPath: "id" });
		});
		request.addEventListener("blocked", () => {
			reject(new Error("Bookworm database upgrade is blocked by another open tab"));
		});
		request.addEventListener(
			"success",
			() => {
				const db = request.result;
				db.addEventListener("versionchange", () => db.close());
				resolve(db);
			},
			{ once: true }
		);
		request.addEventListener("error", () => reject(request.error), { once: true });
	});
}

export async function readLocalDatabase(db: IDBDatabase): Promise<LocalDbSnapshot> {
	const tx = db.transaction([STORE_STATES, STORE_SYNC, STORE_META], "readonly");
	const statesRequest = tx.objectStore(STORE_STATES).getAll();
	const syncsRequest = tx.objectStore(STORE_SYNC).getAll();
	const metaRequest = tx.objectStore(STORE_META).getAll();
	const metaKeysRequest = tx.objectStore(STORE_META).getAllKeys();
	await txComplete(tx);

	const meta = new Map<string, unknown>();
	metaKeysRequest.result.forEach((key, i) => meta.set(String(key), metaRequest.result[i]));
	return { states: statesRequest.result, syncs: syncsRequest.result, meta };
}

export async function writeLocalBatch(db: IDBDatabase, batch: LocalBatch): Promise<void> {
	const tx = db.transaction(ALL_STORES, "readwrite");
	const states = tx.objectStore(STORE_STATES);
	const syncs = tx.objectStore(STORE_SYNC);
	const meta = tx.objectStore(STORE_META);
	const backups = tx.objectStore(STORE_BACKUPS);

	for (const record of batch.putStates ?? []) states.put(record);
	// sync has no inline keyPath; key by user id explicitly on put.
	for (const record of batch.putSyncs ?? []) syncs.put(record, record.user.id);
	for (const id of batch.deleteSyncIds ?? []) syncs.delete(id);
	for (const [key, value] of batch.putMeta ?? []) meta.put(value, key);
	for (const record of batch.putBackups ?? []) backups.put(record);
	await txComplete(tx);
}
