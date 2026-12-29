import { mergeStudies } from "./merge";
import { dropOutboxStudyCards, putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import { pruneStudyCards } from "./study-prune";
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
		const title = studyTitle(study);
		const color = prev?.color ?? study.color ?? "white";
		const metaChanged = !prev || title !== prev.title || color !== (prev.color ?? "white");
		const prevUpdated = outbox.studies[study.id]?.value.updatedAt ?? 0;
		const updatedAt = Math.max(
			now,
			prev ? studyUpdatedMs(prev) + 1 : 0,
			prevUpdated + (prevUpdated ? 1 : 0)
		);
		const merged: Study = {
			...(prev ? mergeStudies({ previous: prev, incoming: study }) : study),
			title,
			color,
			updatedAt: metaChanged
				? new Date(updatedAt).toISOString()
				: (prev.updatedAt ?? study.updatedAt),
		};
		const pruned = pruneStudyCards({ progress, outbox, study: merged, now });
		progress = pruned.progress;
		outbox = pruned.outbox;
		studies = prev
			? studies.map((s) => (s.id === merged.id ? merged : s))
			: [...studies, merged];
		if (metaChanged) {
			outbox = putOutboxStudy({
				outbox,
				entry: { studyId: study.id, title, color, deleted: false, updatedAt },
			});
		}
	}
	return { state: { ...state, studies, progress }, outbox };
}
