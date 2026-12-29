import { dropOutboxStudyCards } from "./outbox";
import type { Outbox } from "./outbox";
import { applyRemoteStudyUpdates } from "./study-updates";
import type { RemoteStudy } from "./sync-types";
import type { CardProgress, Study } from "./types";

export function applyServerStudies({
	studies,
	progress,
	outbox,
	serverStudies,
}: {
	studies: Study[];
	progress: Record<string, CardProgress>;
	outbox: Outbox;
	serverStudies: RemoteStudy[];
}): {
	studies: Study[];
	progress: Record<string, CardProgress>;
	outbox: Outbox;
	fetchIds: string[];
	removeIds: string[];
} {
	let nextStudies = studies;
	let nextProgress = progress;
	let nextOutbox = outbox;
	const fetchIds = new Set<string>();
	const removeIds: string[] = [];
	const updates: RemoteStudy[] = [];

	for (const remote of serverStudies) {
		const pending = nextOutbox.studies[remote.studyId];
		if (pending && pending.value.updatedAt > remote.updatedAt) continue;

		const localIndex = nextStudies.findIndex((s) => s.id === remote.studyId);
		if (remote.deleted) {
			// Also clear a not-yet-downloaded study from pendingStudies. Otherwise
			// the next download would recreate a study deleted on another device.
			removeIds.push(remote.studyId);
			fetchIds.delete(remote.studyId);
			if (localIndex !== -1) {
				nextStudies = nextStudies.filter((s) => s.id !== remote.studyId);
			}
			const prefix = `${remote.studyId}:`;
			nextProgress = Object.fromEntries(
				Object.entries(nextProgress).filter(([key]) => !key.startsWith(prefix))
			);
			nextOutbox = dropOutboxStudyCards(nextOutbox, remote.studyId);
			// Drop the superseded study entry too so an equal-timestamp tombstone
			// cannot be followed by a re-push that ties and revives the study.
			if (pending) {
				const studiesMap = { ...nextOutbox.studies };
				delete studiesMap[remote.studyId];
				nextOutbox = { ...nextOutbox, studies: studiesMap };
			}
			continue;
		}

		if (localIndex === -1) {
			fetchIds.add(remote.studyId);
		} else {
			updates.push(remote);
		}
	}

	if (updates.length > 0) nextStudies = applyRemoteStudyUpdates(nextStudies, updates);
	return {
		studies: nextStudies,
		progress: nextProgress,
		outbox: nextOutbox,
		fetchIds: [...fetchIds],
		removeIds,
	};
}
