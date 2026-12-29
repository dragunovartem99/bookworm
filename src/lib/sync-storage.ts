import { scheduleSyncPersistence } from "./storage-persistence";
import type { RemoteCard, StoredSync, SyncMirror } from "./sync-types";
import type { CardProgress } from "./types";

const syncCache = new Map<string, StoredSync>();

export function syncUserKey(userId: string): string {
	return `bookworm:sync:user:${encodeURIComponent(userId)}`;
}

export function emptyMirror(): SyncMirror {
	return { cursor: 0, syncedProgress: {}, syncedStudies: {} };
}

function legacyCardToRemote(key: string, value: CardProgress): RemoteCard {
	const reviewedAt = Date.parse(value.lastReviewed ?? "") || Date.parse(value.due) || 0;
	return {
		cardKey: key,
		dueAt: Date.parse(value.due) || reviewedAt,
		interval: value.interval,
		reviews: value.reviews,
		lapses: value.lapses,
		reviewedAt,
		deleted: false,
	};
}

export function parseStoredSync(value: unknown): StoredSync | null {
	if (typeof value !== "object" || value === null) return null;
	const raw = value as Omit<Partial<StoredSync>, "version" | "user"> & {
		version?: number;
		user?: { id?: string; username?: string };
	};
	const userId = raw.user?.id;
	if ((raw.version !== 1 && raw.version !== 2) || typeof userId !== "string" || !userId) {
		return null;
	}
	if (
		!raw.syncedProgress ||
		typeof raw.syncedProgress !== "object" ||
		!raw.syncedStudies ||
		typeof raw.syncedStudies !== "object"
	) {
		return null;
	}

	const syncedProgress: Record<string, RemoteCard> = {};
	for (const [key, entry] of Object.entries(raw.syncedProgress)) {
		if (typeof entry !== "object" || entry === null) return null;
		const remote =
			"dueAt" in entry
				? (entry as RemoteCard)
				: legacyCardToRemote(key, entry as CardProgress);
		syncedProgress[key] = { ...remote, deleted: Boolean(remote.deleted) };
	}

	return {
		version: 2,
		user: { id: userId, username: String(raw.user?.username ?? userId) },
		sessionToken: String(raw.sessionToken ?? ""),
		sessionExpiresAt: Number(raw.sessionExpiresAt ?? 0),
		cursor: Number(raw.cursor ?? 0),
		syncedProgress,
		syncedStudies: { ...raw.syncedStudies },
		...(raw.syncedStats ? { syncedStats: { ...raw.syncedStats } } : {}),
		...(typeof raw.epoch === "string" && raw.epoch ? { epoch: raw.epoch } : {}),
	};
}

export function loadStoredSync(userId: string): StoredSync | null {
	const cached = syncCache.get(userId);
	if (!cached) return null;
	const expired = (cached.sessionExpiresAt ?? 0) * 1000 <= Date.now();
	return {
		...cached,
		sessionToken: expired ? "" : cached.sessionToken,
	};
}

export function saveStoredSync(data: StoredSync): void {
	const normalized: StoredSync = { ...data, version: 2 };
	syncCache.set(normalized.user.id, normalized);
	scheduleSyncPersistence(normalized.user.id, normalized);
}

export function clearStoredSync(userId: string): void {
	syncCache.delete(userId);
	scheduleSyncPersistence(userId, null);
}

export function hydrateStoredSyncs(records: Map<string, StoredSync>): void {
	syncCache.clear();
	for (const [userId, record] of records) syncCache.set(userId, record);
}

export function storedToMirror(stored: StoredSync | null): SyncMirror {
	if (!stored) return emptyMirror();
	return {
		cursor: stored.cursor,
		syncedProgress: { ...stored.syncedProgress },
		syncedStudies: { ...stored.syncedStudies },
		...(stored.syncedStats ? { syncedStats: { ...stored.syncedStats } } : {}),
		...(stored.epoch ? { epoch: stored.epoch } : {}),
	};
}
