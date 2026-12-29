import type { StoredSync, SyncMirror } from "./sync-types";

export function syncUserKey(userId: string): string {
	return `bookworm:sync:user:${encodeURIComponent(userId)}`;
}

export function emptyMirror(): SyncMirror {
	return { cursor: 0, syncedProgress: {}, syncedStudies: {} };
}

export function loadStoredSync(userId: string): StoredSync | null {
	try {
		const raw = localStorage.getItem(syncUserKey(userId));
		if (!raw) return null;

		const parsed = JSON.parse(raw) as Partial<StoredSync>;
		if (
			parsed.version !== 1 ||
			parsed.user?.id !== userId ||
			!parsed.syncedProgress ||
			!parsed.syncedStudies
		) {
			return null;
		}

		const expired = (parsed.sessionExpiresAt ?? 0) * 1000 <= Date.now();
		return {
			version: 1,
			user: parsed.user,
			sessionToken: expired ? "" : (parsed.sessionToken ?? ""),
			sessionExpiresAt: parsed.sessionExpiresAt ?? 0,
			cursor: parsed.cursor ?? 0,
			syncedProgress: parsed.syncedProgress,
			syncedStudies: parsed.syncedStudies,
		};
	} catch {
		return null;
	}
}

// Always writes under the user's own key derived from data.user.id, so an
// in-flight callback from a previous session can never write into another user.
export function saveStoredSync(data: StoredSync): void {
	try {
		localStorage.setItem(syncUserKey(data.user.id), JSON.stringify(data));
	} catch {
		// Storage full or private mode: sync keeps working in memory.
	}
}

export function clearStoredSync(userId: string): void {
	try {
		localStorage.removeItem(syncUserKey(userId));
	} catch {
		// Ignore unavailable storage.
	}
}
