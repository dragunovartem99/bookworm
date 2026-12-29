import { emptyState, parseState } from "./storage";
import type { PersistedState } from "./types";

const ACTIVE_USER_KEY = "bookworm:active-user";
const GUEST_STATE_KEY = "bookworm:state:v1";
const USER_STATE_PREFIX = "bookworm:state:user:";
export const LICHESS_TOKEN_OWNER_KEY = "bookworm.lichess-token-owner";

export function setLichessTokenOwner(userId: string): void {
	try {
		sessionStorage.setItem(LICHESS_TOKEN_OWNER_KEY, userId);
	} catch {
		// Ignore unavailable sessionStorage.
	}
}

export function userStateKey(userId: string): string {
	return `${USER_STATE_PREFIX}${encodeURIComponent(userId)}`;
}

export function activeUserId(): string | null {
	try {
		return localStorage.getItem(ACTIVE_USER_KEY);
	} catch {
		return null;
	}
}

export function setActiveUserId(userId: string | null): void {
	try {
		if (userId) localStorage.setItem(ACTIVE_USER_KEY, userId);
		else localStorage.removeItem(ACTIVE_USER_KEY);
	} catch {
		// Ignore unavailable localStorage.
	}
}

export function loadStateForUser(userId: string | null): PersistedState {
	try {
		const key = userId ? userStateKey(userId) : GUEST_STATE_KEY;
		const raw = localStorage.getItem(key);
		return raw ? parseState(raw) : emptyState();
	} catch {
		return emptyState();
	}
}

export function saveStateForUser(state: PersistedState, userId: string | null): void {
	try {
		const key = userId ? userStateKey(userId) : GUEST_STATE_KEY;
		localStorage.setItem(key, JSON.stringify(state));
	} catch {
		// Quota or private mode: in-memory state keeps working.
	}
}

export function loadCurrentState(): PersistedState {
	return loadStateForUser(activeUserId());
}

export function saveCurrentState(state: PersistedState): void {
	saveStateForUser(state, activeUserId());
}

// Switches folders without ever merging or deleting them: saves the current
// library into the previous active folder, moves the active pointer and loads
// the target folder (guest when nextUserId is null).
export function switchUserContext(options: {
	nextUserId: string | null;
	currentState: PersistedState;
}): PersistedState {
	saveStateForUser(options.currentState, activeUserId());
	setActiveUserId(options.nextUserId);
	return loadStateForUser(options.nextUserId);
}
