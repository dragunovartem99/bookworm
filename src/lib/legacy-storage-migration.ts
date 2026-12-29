import { readLegacyLocalStorage } from "./legacy-storage-import";
import { openLocalDatabase, readLocalDatabase, writeLocalBatch } from "./local-db";
import { buildStorageBootstrap } from "./storage-bootstrap";
import {
	flushLocalPersistence,
	resetPersistenceQueue,
	setPersistenceWriter,
} from "./storage-persistence";
import { hydrateStoredSyncs } from "./sync-storage";
import { hydrateUserStorage, setActiveUserId } from "./user-storage";

const SESSION_TOKEN_KEY = "bookworm.lichess-access-token";
const OWNER_KEY = "bookworm.lichess-token-owner";

let database: IDBDatabase | null = null;
let initPromise: Promise<void> | null = null;

function applyTabSessionSideEffects(options: {
	tokenOwnerToSet: string | null;
	clearSessionToken: boolean;
}) {
	try {
		if (options.tokenOwnerToSet) sessionStorage.setItem(OWNER_KEY, options.tokenOwnerToSet);
		if (options.clearSessionToken) {
			sessionStorage.removeItem(SESSION_TOKEN_KEY);
			sessionStorage.removeItem(OWNER_KEY);
		}
	} catch {
		// Ignore unavailable sessionStorage.
	}
}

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
		: {
				states: [],
				syncs: [],
				meta: new Map(),
				backups: [],
			};
	const boot = buildStorageBootstrap(snapshot, readLegacyLocalStorage());

	if (database) {
		const db = database;
		await writeLocalBatch(db, boot.batch);
		setPersistenceWriter((batch) => writeLocalBatch(db, batch));
	}

	hydrateUserStorage(boot.states, boot.activeUser);
	hydrateStoredSyncs(boot.syncs);
	setActiveUserId(boot.activeUser);
	await flushLocalPersistence();

	if (database && boot.consumedKeys.length > 0) {
		try {
			for (const key of boot.consumedKeys) localStorage.removeItem(key);
		} catch {
			// IDB already holds the migrated records; stale localStorage is ignored next boot.
		}
	}
	applyTabSessionSideEffects(boot);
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
