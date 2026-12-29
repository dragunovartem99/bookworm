import { ref } from "vue";
import type { Ref } from "vue";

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
type LocalEditListener = (userId: string | null) => void;

const recordCache = new Map<string, UserRecord>();
const localEditListeners = new Set<LocalEditListener>();
let currentActiveUserId: string | null = null;
export const activeLibraryState: Ref<PersistedState> = ref(loadStateForUser(null));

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
	activeLibraryState.value = loadStateForUser(userId);
	scheduleMetaPersistence(ACTIVE_USER_META_KEY, userId);
}

export function loadStateForUser(userId: string | null): PersistedState {
	return recordCache.get(folderKey(userId))?.state ?? emptyState();
}

export function loadOutboxForUser(userId: string | null = currentActiveUserId): Outbox {
	return recordCache.get(folderKey(userId))?.outbox ?? emptyOutbox();
}

export function onLocalLibraryEdit(listener: LocalEditListener): () => void {
	localEditListeners.add(listener);
	return () => localEditListeners.delete(listener);
}

function commitRecord(
	userId: string | null,
	edit: (current: UserRecord) => UserRecord,
	notifyLocalEdit: boolean
): PersistedState {
	const key = folderKey(userId);
	const current = recordCache.get(key) ?? { state: emptyState(), outbox: emptyOutbox() };
	const next = edit(current);
	recordCache.set(key, next);
	scheduleStatePersistence(key, userId, next.state, next.outbox);
	if (key === folderKey(currentActiveUserId)) activeLibraryState.value = next.state;
	if (notifyLocalEdit && next.outbox !== current.outbox) {
		for (const listener of localEditListeners) listener(userId);
	}
	return next.state;
}

export function commitLocalEdit(options: {
	userId?: string | null;
	edit: (current: UserRecord) => UserRecord;
}): PersistedState {
	const userId = options.userId === undefined ? currentActiveUserId : options.userId;
	return commitRecord(userId, options.edit, true);
}

// Applies server-authoritative sync/download results without scheduling a push.
export function commitSyncState(userId: string | null, next: UserRecord): PersistedState {
	return commitRecord(userId, () => next, false);
}

export function saveStateForUser(state: PersistedState, userId: string | null): void {
	commitRecord(userId, (current) => ({ state, outbox: current.outbox }), false);
}

export function switchUserContext(nextUserId: string | null): PersistedState {
	setActiveUserId(nextUserId);
	return loadStateForUser(nextUserId);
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
	activeLibraryState.value = loadStateForUser(active);
}
