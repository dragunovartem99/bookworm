import { mergeStudies } from "./merge";
import { cardTombstone, dropOutboxStudyCards, putOutboxCard, putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import { withoutOrphanedStudyProgress } from "./progress-reset";
import { cardReviewMs } from "./scheduler";
import { studyTitle } from "./study-updates";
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
	const prev = outbox.studies[studyId]?.value;
	const localStudy = state.studies.find((s) => s.id === studyId);
	outbox = dropOutboxStudyCards(outbox, studyId);
	outbox = putOutboxStudy({
		outbox,
		entry: {
			studyId,
			title: prev?.title ?? "",
			color: prev?.color ?? localStudy?.color ?? "white",
			deleted: true,
			updatedAt: Math.max(now, (prev?.updatedAt ?? 0) + 1),
		},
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
		const prevUpdated = outbox.studies[study.id]?.value.updatedAt ?? 0;
		const updatedAt = Math.max(now, prevUpdated + (prevUpdated ? 1 : 0));
		const merged = {
			...(prev ? mergeStudies({ previous: prev, incoming: study }) : study),
			color: prev?.color ?? study.color ?? "white",
			updatedAt: new Date(updatedAt).toISOString(),
		};
		const nextProgress = withoutOrphanedStudyProgress({ progress, study: merged });
		for (const [key, card] of Object.entries(progress)) {
			if (!(key in nextProgress)) {
				outbox = putOutboxCard({
					outbox,
					entry: cardTombstone({
						prev: outbox.cards[key]?.value,
						key,
						now: Math.max(now, cardReviewMs(card) + 1),
					}),
				});
			}
		}
		progress = nextProgress;
		studies = prev
			? studies.map((s) => (s.id === merged.id ? merged : s))
			: [...studies, merged];
		outbox = putOutboxStudy({
			outbox,
			entry: {
				studyId: study.id,
				title: studyTitle(study),
				color: merged.color ?? "white",
				deleted: false,
				updatedAt,
			},
		});
	}
	return { state: { ...state, studies, progress }, outbox };
}
