import type { Ref } from "vue";

import { mergeStudies } from "./merge";
import { studyUpdatedMs } from "./study-updates";
import type { RemoteStudy } from "./sync-types";
import type { Study } from "./types";
import { commitSyncState, loadOutboxForUser, loadStateForUser } from "./user-storage";

export type SyncRoundOptions = {
	userId: Ref<string | null>;
	sessionToken: Ref<string>;
	cursor: Ref<number>;
	epoch: Ref<string | undefined>;
	pendingStudies: Ref<RemoteStudy[]>;
	accessToken: Ref<string>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	onPersistMeta: (meta: {
		cursor: number;
		epoch?: string;
		pendingStudies: RemoteStudy[];
	}) => void;
	onUnauthorized: () => void;
};

// Merges a downloaded PGN with the server study metadata. Local unsynced study
// metadata (if newer than meta) wins over both server meta and PGN header defaults.
export function mergeDownloadedStudy(userId: string, study: Study, meta?: RemoteStudy): void {
	const state = loadStateForUser(userId);
	const outbox = loadOutboxForUser(userId);
	const localMeta = outbox.studies[study.id]?.value;
	if (localMeta?.deleted) return;

	const prev = state.studies.find((s) => s.id === study.id);
	const useLocal = localMeta && (!meta || localMeta.updatedAt >= meta.updatedAt);
	const title = useLocal ? localMeta.title : meta?.title || prev?.title || study.title;
	const color = useLocal
		? localMeta.color
		: (meta?.color ?? prev?.color ?? study.color ?? "white");
	const updatedAtMs = useLocal
		? localMeta.updatedAt
		: (meta?.updatedAt ?? (prev ? studyUpdatedMs(prev) : studyUpdatedMs(study)));

	const incoming: Study = {
		...study,
		title,
		color,
		...(updatedAtMs ? { updatedAt: new Date(updatedAtMs).toISOString() } : {}),
	};
	const merged = prev ? mergeStudies({ previous: prev, incoming }) : incoming;
	const withMeta: Study = { ...merged, title, color, updatedAt: incoming.updatedAt };
	const studies = prev
		? state.studies.map((s) => (s.id === withMeta.id ? withMeta : s))
		: [...state.studies, withMeta];
	commitSyncState(userId, { state: { ...state, studies }, outbox });
}
