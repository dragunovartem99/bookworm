import type { Ref } from "vue";

import { mergeStudies } from "./merge";
import type { RemoteStudy } from "./sync-types";
import type { Study } from "./types";
import { commitSyncState, loadOutboxForUser, loadStateForUser } from "./user-storage";

export type SyncRoundOptions = {
	userId: Ref<string | null>;
	sessionToken: Ref<string>;
	cursor: Ref<number>;
	epoch: Ref<string | undefined>;
	pendingStudyIds: Ref<string[]>;
	accessToken: Ref<string>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	onPersistMeta: (meta: { cursor: number; epoch?: string; pendingStudyIds: string[] }) => void;
	onUnauthorized: () => void;
};

export function mergeDownloadedStudy(userId: string, study: Study, meta?: RemoteStudy): void {
	const state = loadStateForUser(userId);
	const outbox = loadOutboxForUser(userId);
	if (outbox.studies[study.id]?.value.deleted) return;
	const prev = state.studies.find((s) => s.id === study.id);
	const incoming = meta
		? {
				...study,
				title: meta.title || study.title,
				color: meta.color,
				updatedAt: new Date(meta.updatedAt).toISOString(),
			}
		: study;
	const merged = prev ? mergeStudies({ previous: prev, incoming }) : incoming;
	const studies = prev
		? state.studies.map((s) => (s.id === merged.id ? merged : s))
		: [...state.studies, merged];
	commitSyncState(userId, { state: { ...state, studies }, outbox });
}
