import type { BoardColor, UserStats } from "./types";

export type SyncStatus = "syncing" | "synced" | "offline";

export type SyncRoundResult = {
	ok: boolean;
	hasMore: boolean;
	error?: string;
	retryAfterMs?: number;
};

export type SyncUser = { id: string; username: string };

export type AuthSession = { token: string; expiresAt: number; user: SyncUser };

export type RemoteStudy = {
	studyId: string;
	title: string;
	color: BoardColor;
	deleted: boolean;
	updatedAt: number;
};

export type RemoteCard = {
	cardKey: string;
	dueAt: number;
	interval: number;
	reviews: number;
	lapses: number;
	reviewedAt: number;
	deleted: boolean;
};

export type RemoteReset = {
	prefix: string;
	resetAt: number;
};

export type SyncPush = {
	since: number;
	studies: RemoteStudy[];
	progress: RemoteCard[];
	resets: RemoteReset[];
	stats?: UserStats;
};

export type SyncResponse = {
	seq: number;
	epoch?: string;
	studies: RemoteStudy[];
	progress: RemoteCard[];
	resets: RemoteReset[];
	stats?: UserStats;
};

export type StoredSync = {
	version: 3;
	user: SyncUser;
	sessionToken: string;
	sessionExpiresAt: number;
	cursor: number;
	epoch?: string;
	pendingStudies?: RemoteStudy[];
};
