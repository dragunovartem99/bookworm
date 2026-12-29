import { mergeStudies } from "./merge";
import { cardTombstone, dropOutboxStudyCards, putOutboxCard, putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import { withoutOrphanedStudyProgress } from "./progress-reset";
import { studyTitle, studyUpdatedMs } from "./study-updates";
import type { PersistedState, Study } from "./types";

export type StudyEditSnapshot = { state: PersistedState; outbox: Outbox };

export function removeLocalStudy({
	state,
	outbox,
	studyId,
	now = Date.now(),
}: {
	state: PersistedState;
	outbox: Outbox;
	studyId: string;
	now?: number;
}): StudyEditSnapshot {
	const prev = outbox.studies[studyId];
	const removed = { studyId, deleted: true } as const;
	outbox = dropOutboxStudyCards(outbox, studyId);
	outbox = putOutboxStudy(outbox, {
		...removed,
		title: prev?.title ?? "",
		color: prev?.color ?? "white",
		chapterId: prev?.chapterId ?? "",
		updatedAt: Math.max(now, (prev?.updatedAt ?? 0) + 1),
	});
	const prefix = `${studyId}:`;
	const progress = Object.fromEntries(
		Object.entries(state.progress).filter(([key]) => !key.startsWith(prefix))
	);
	const studies = state.studies.filter((s) => s.id !== studyId);
	return { state: { ...state, studies, progress }, outbox };
}

export function upsertLocalStudies({
	state,
	outbox,
	incoming,
	now = Date.now(),
}: {
	state: PersistedState;
	outbox: Outbox;
	incoming: Study[];
	now?: number;
}): StudyEditSnapshot {
	let progress = state.progress;
	let studies = [...state.studies];
	for (const study of incoming) {
		const prev = studies.find((s) => s.id === study.id);
		const merged = prev ? mergeStudies({ previous: prev, incoming: study }) : study;
		const nextProgress = withoutOrphanedStudyProgress({ progress, study: merged });
		for (const key of Object.keys(progress)) {
			if (!(key in nextProgress)) {
				outbox = putOutboxCard(outbox, cardTombstone(outbox.cards[key], key, now));
			}
		}
		progress = nextProgress;
		studies = prev
			? studies.map((s) => (s.id === merged.id ? merged : s))
			: [...studies, merged];
		const pending = outbox.studies[study.id];
		const baseUpdated = studyUpdatedMs(merged) || now;
		const prevUpdated = pending?.updatedAt ?? 0;
		outbox = putOutboxStudy(outbox, {
			studyId: study.id,
			title: studyTitle(study),
			color: pending?.color ?? "white",
			chapterId: pending?.chapterId ?? "",
			deleted: false,
			updatedAt: pending?.deleted
				? Math.max(baseUpdated, prevUpdated + 1)
				: Math.max(baseUpdated, prevUpdated),
		});
	}
	return { state: { ...state, studies, progress }, outbox };
}
