import type { CardProgress, UserStats } from "./types";

export type SyncUser = { id: string; username: string };

export type AuthSession = { token: string; expiresAt: number; user: SyncUser };

export type RemoteStudy = {
	studyId: string;
	title: string;
	color: string;
	chapterId: string;
	deleted: boolean;
};

export type RemoteCard = {
	cardKey: string;
	dueAt: number;
	interval: number;
	reviews: number;
	lapses: number;
	reviewedAt: number;
};

export type SyncResponse = {
	seq: number;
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

export type SyncedStudy = { title: string; color: string; chapterId: string };

export type SyncMirror = {
	cursor: number;
	syncedProgress: Record<string, CardProgress>;
	syncedStudies: Record<string, SyncedStudy>;
	syncedStats?: UserStats;
};

export type StoredSync = SyncMirror & {
	version: 1;
	user: SyncUser;
	sessionToken: string;
	sessionExpiresAt: number;
};
