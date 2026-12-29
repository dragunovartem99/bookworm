import { emptyState } from "./storage";
import { scheduleMetaPersistence, scheduleStatePersistence } from "./storage-persistence";
import type { PersistedState } from "./types";

export const ACTIVE_USER_META_KEY = "activeUserId";
const GUEST_FOLDER_KEY = "guest";
export const LICHESS_TOKEN_OWNER_KEY = "bookworm.lichess-token-owner";

const stateCache = new Map<string, PersistedState>();
let currentActiveUserId: string | null = null;

export function folderKey(userId: string | null): string {
	return userId ? `user:${userId}` : GUEST_FOLDER_KEY;
}

export function setLichessTokenOwner(userId: string): void {
	try {
		sessionStorage.setItem(LICHESS_TOKEN_OWNER_KEY, userId);
	} catch {
		// Ignore unavailable sessionStorage.
	}
}

export function activeUserId(): string | null {
	return currentActiveUserId;
}

export function setActiveUserId(userId: string | null): void {
	currentActiveUserId = userId;
	scheduleMetaPersistence(ACTIVE_USER_META_KEY, userId);
}

export function loadStateForUser(userId: string | null): PersistedState {
	return stateCache.get(folderKey(userId)) ?? emptyState();
}

export function saveStateForUser(state: PersistedState, userId: string | null): void {
	stateCache.set(folderKey(userId), state);
	scheduleStatePersistence(folderKey(userId), userId, state);
}

export function loadCurrentState(): PersistedState {
	return loadStateForUser(activeUserId());
}

export function saveCurrentState(state: PersistedState): void {
	saveStateForUser(state, activeUserId());
}

export function switchUserContext(options: {
	nextUserId: string | null;
	currentState: PersistedState;
}): PersistedState {
	saveStateForUser(options.currentState, activeUserId());
	setActiveUserId(options.nextUserId);
	return loadStateForUser(options.nextUserId);
}

export function hydrateUserStorage(
	records: Map<string, PersistedState>,
	active: string | null
): void {
	stateCache.clear();
	for (const [key, state] of records) stateCache.set(key, state);
	currentActiveUserId = active;
}
