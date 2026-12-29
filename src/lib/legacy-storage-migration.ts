import { emptyState } from "./storage";
import { loadStoredSync, syncUserKey } from "./sync-storage";
import {
	LICHESS_TOKEN_OWNER_KEY,
	activeUserId,
	setActiveUserId,
	userStateKey,
} from "./user-storage";

const LEGACY_SYNC_KEY = "bookworm:sync:v1";
const LEGACY_STATE_KEY = "bookworm:state:v1";
const MIGRATED_FLAG = "bookworm:user-storage-migrated:v1";
const TOKEN_KEY = "bookworm.lichess-access-token";

// Runs once on boot before state/session refs are created. Moves a pre-existing
// signed-in session into its user folder and gives the guest a clean folder so
// signing out later never exposes the previous user's private studies.
export function prepareUserStorage(): void {
	try {
		migrateLegacyStorage();
		validateActiveSession();
	} catch {
		// Storage unavailable: fall back to in-memory empty state.
	}
}

function migrateLegacyStorage(): void {
	if (localStorage.getItem(MIGRATED_FLAG)) return;

	const legacySync = localStorage.getItem(LEGACY_SYNC_KEY);
	if (legacySync) {
		const parsed = JSON.parse(legacySync) as {
			user?: { id?: string };
			sessionToken?: string;
			sessionExpiresAt?: number;
		};
		const userId = parsed.user?.id;
		if (userId) {
			const userSyncKey = syncUserKey(userId);
			if (!localStorage.getItem(userSyncKey)) localStorage.setItem(userSyncKey, legacySync);
			localStorage.removeItem(LEGACY_SYNC_KEY);

			const sessionActive =
				Boolean(parsed.sessionToken) && (parsed.sessionExpiresAt ?? 0) * 1000 > Date.now();
			if (sessionActive) adoptLegacyStateForUser(userId);
		}
	}

	localStorage.setItem(MIGRATED_FLAG, "1");
}

function adoptLegacyStateForUser(userId: string): void {
	const legacyState = localStorage.getItem(LEGACY_STATE_KEY);
	if (legacyState && !localStorage.getItem(userStateKey(userId))) {
		localStorage.setItem(userStateKey(userId), legacyState);
		localStorage.setItem(LEGACY_STATE_KEY, JSON.stringify(emptyState()));
	}
	setActiveUserId(userId);
	if (sessionStorage.getItem(TOKEN_KEY)) {
		sessionStorage.setItem(LICHESS_TOKEN_OWNER_KEY, userId);
	}
}

function validateActiveSession(): void {
	const id = activeUserId();
	if (id) {
		const stored = loadStoredSync(id);
		if (stored && stored.sessionToken && stored.user.id === id) return;
		setActiveUserId(null);
	}

	// Never leave an unowned Lichess token for a guest after a full reload.
	sessionStorage.removeItem(TOKEN_KEY);
	sessionStorage.removeItem(LICHESS_TOKEN_OWNER_KEY);
}
