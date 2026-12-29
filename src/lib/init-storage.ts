import { openLocalDatabase, readLocalDatabase, writeLocalBatch } from "./local-db";
import type { LocalBatch } from "./local-db";
import { buildStorageBootstrap } from "./storage-bootstrap";
import {
	flushLocalPersistence,
	resetPersistenceQueue,
	setPersistenceWriter,
} from "./storage-persistence";
import { hydrateStoredSyncs } from "./sync-storage";
import { hydrateUserStorage, setActiveUserId } from "./user-storage";

let database: IDBDatabase | null = null;
let initPromise: Promise<void> | null = null;

async function initStorage(): Promise<void> {
	try {
		database = await openLocalDatabase();
	} catch (error) {
		console.warn("IndexedDB unavailable; using in-memory storage", error);
		database = null;
		setPersistenceWriter(null);
	}
	const snapshot = database
		? await readLocalDatabase(database)
		: { states: [], syncs: [], meta: new Map<string, unknown>() };
	const boot = buildStorageBootstrap(snapshot);

	if (database) {
		const db = database;
		await writeLocalBatch(db, boot.batch);
		setPersistenceWriter((batch: LocalBatch) => writeLocalBatch(db, batch));
	}

	hydrateUserStorage(boot.records, boot.active);
	hydrateStoredSyncs(boot.syncs);
	setActiveUserId(boot.active);
	await flushLocalPersistence();
}

export function prepareUserStorage(): Promise<void> {
	if (!initPromise) initPromise = initStorage();
	return initPromise;
}

export function resetUserStorageForTests(): void {
	resetPersistenceQueue();
	hydrateUserStorage(new Map(), null);
	hydrateStoredSyncs(new Map());
	if (database) database.close();
	database = null;
	initPromise = null;
}
