export const LEGACY_SYNC_KEY = "bookworm:sync:v1";
export const LEGACY_STATE_KEY = "bookworm:state:v1";
export const LEGACY_ACTIVE_KEY = "bookworm:active-user";
export const MIGRATED_FLAG = "bookworm:user-storage-migrated:v1";
export const USER_STATE_PREFIX = "bookworm:state:user:";
export const USER_SYNC_PREFIX = "bookworm:sync:user:";

export function decodeSuffix(key: string, prefix: string): string | null {
	try {
		return decodeURIComponent(key.slice(prefix.length));
	} catch {
		return null;
	}
}

function isLegacyKey(key: string): boolean {
	return (
		key.startsWith("bookworm:state") ||
		key.startsWith("bookworm:sync") ||
		key === LEGACY_ACTIVE_KEY ||
		key === MIGRATED_FLAG
	);
}

export function readLegacyLocalStorage(): Map<string, string> {
	const entries = new Map<string, string>();
	try {
		for (let i = 0; i < localStorage.length; i++) {
			const key = localStorage.key(i);
			if (key && isLegacyKey(key)) entries.set(key, localStorage.getItem(key) ?? "");
		}
	} catch {
		// Unavailable localStorage means there is nothing to import.
	}
	return entries;
}
