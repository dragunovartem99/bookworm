import type { LocalStateRecord } from "./local-db";
import type { Outbox } from "./outbox";
import { emptyOutbox } from "./outbox";
import { emptyState } from "./storage";
import { scheduleMetaPersistence, scheduleStatePersistence } from "./storage-persistence";
import type { PersistedState } from "./types";

export const ACTIVE_USER_META_KEY = "activeUserId";
const GUEST_FOLDER_KEY = "guest";
export const LICHESS_TOKEN_OWNER_KEY = "bookworm.lichess-token-owner";

type UserRecord = { state: PersistedState; outbox: Outbox };

const recordCache = new Map<string, UserRecord>();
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
	return recordCache.get(folderKey(userId))?.state ?? emptyState();
}

export function loadOutboxForUser(userId: string | null = currentActiveUserId): Outbox {
	return recordCache.get(folderKey(userId))?.outbox ?? emptyOutbox();
}

export function saveStateForUser(state: PersistedState, userId: string | null): void {
	const outbox = loadOutboxForUser(userId);
	recordCache.set(folderKey(userId), { state, outbox });
	scheduleStatePersistence(folderKey(userId), userId, state, outbox);
}

export function loadCurrentState(): PersistedState {
	return loadStateForUser(currentActiveUserId);
}

export function saveCurrentState(state: PersistedState): void {
	saveStateForUser(state, currentActiveUserId);
}

export function commitLocalEdit(options: {
	userId?: string | null;
	edit: (current: UserRecord) => UserRecord;
}): PersistedState {
	const userId = options.userId === undefined ? currentActiveUserId : options.userId;
	const key = folderKey(userId);
	const current = recordCache.get(key) ?? { state: emptyState(), outbox: emptyOutbox() };
	const next = options.edit(current);
	recordCache.set(key, next);
	scheduleStatePersistence(key, userId, next.state, next.outbox);
	return next.state;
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
	records: Map<string, LocalStateRecord>,
	active: string | null
): void {
	recordCache.clear();
	for (const [key, record] of records) {
		recordCache.set(key, { state: record.state, outbox: record.outbox ?? emptyOutbox() });
	}
	currentActiveUserId = active;
}
