import type { UserStats } from "./types";

export type SyncUser = { id: string; username: string };

export type AuthSession = { token: string; expiresAt: number; user: SyncUser };

export type RemoteStudy = {
	studyId: string;
	title: string;
	color: string;
	chapterId: string;
	deleted: boolean;
	updatedAt?: number;
};

export type RemoteCard = {
	cardKey: string;
	dueAt: number;
	interval: number;
	reviews: number;
	lapses: number;
	reviewedAt: number;
	deleted?: boolean;
};

export type SyncResponse = {
	seq: number;
	epoch?: string;
	studies: RemoteStudy[];
	progress: RemoteCard[];
	stats?: UserStats;
};

export type SyncPush = {
	since: number;
	studies: RemoteStudy[];
	progress: RemoteCard[];
	stats?: UserStats;
};

export type SyncedStudy = {
	title: string;
	color: string;
	chapterId: string;
	updatedAt?: number;
};

export type SyncMirror = {
	cursor: number;
	epoch?: string;
	// Always mirrors rows confirmed by the server (including deleted tombstones),
	// never unacknowledged local values.
	syncedProgress: Record<string, RemoteCard>;
	syncedStudies: Record<string, SyncedStudy>;
	syncedStats?: UserStats;
};

export type StoredSync = SyncMirror & {
	version: 2;
	user: SyncUser;
	sessionToken: string;
	sessionExpiresAt: number;
};
