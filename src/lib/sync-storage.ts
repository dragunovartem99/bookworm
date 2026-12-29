import { scheduleSyncPersistence } from "./storage-persistence";
import type { StoredSync } from "./sync-types";

const syncCache = new Map<string, StoredSync>();

export function isSyncRecordV3(value: unknown): value is StoredSync {
	if (typeof value !== "object" || value === null) return false;
	const raw = value as Partial<StoredSync>;
	return (
		raw.version === 3 &&
		typeof raw.user?.id === "string" &&
		typeof raw.sessionToken === "string" &&
		typeof raw.sessionExpiresAt === "number" &&
		typeof raw.cursor === "number"
	);
}

export function loadStoredSync(userId: string): StoredSync | null {
	const cached = syncCache.get(userId);
	if (!cached) return null;
	const expired = cached.sessionExpiresAt * 1000 <= Date.now();
	return {
		...cached,
		sessionToken: expired ? "" : cached.sessionToken,
	};
}

export function saveStoredSync(data: StoredSync): void {
	const normalized: StoredSync = { ...data, version: 3 };
	syncCache.set(normalized.user.id, normalized);
	scheduleSyncPersistence(normalized.user.id, normalized);
}

export function hydrateStoredSyncs(records: Map<string, StoredSync>): void {
	syncCache.clear();
	for (const [userId, record] of records) syncCache.set(userId, record);
}
