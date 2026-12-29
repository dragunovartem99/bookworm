import type { StoredSync, SyncMirror } from "./sync-types";

const STORAGE_KEY = "bookworm:sync:v1";

export function emptyMirror(): SyncMirror {
	return { cursor: 0, syncedProgress: {}, syncedStudies: {} };
}

export function loadStoredSync(): StoredSync | null {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;

		const parsed = JSON.parse(raw) as Partial<StoredSync>;
		if (
			parsed.version !== 1 ||
			!parsed.user?.id ||
			!parsed.syncedProgress ||
			!parsed.syncedStudies
		) {
			return null;
		}

		// Expired session tokens are dropped, while cursor and mirror stay valid
		// for a one-click Lichess re-login.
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

export function saveStoredSync(data: StoredSync): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
	} catch {
		// Storage full or private mode: sync keeps working for this session in memory.
	}
}

export function clearStoredSync(): void {
	try {
		localStorage.removeItem(STORAGE_KEY);
	} catch {
		// Ignore unavailable storage.
	}
}
