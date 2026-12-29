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
		const localIndex = nextStudies.findIndex((s) => s.id === remote.studyId);

		if (remote.deleted) {
			if (pending && !pending.deleted && (pending.updatedAt ?? 0) > (remote.updatedAt ?? 0))
				continue;
			if (pending?.deleted) {
				nextOutbox = { ...nextOutbox, studies: { ...nextOutbox.studies } };
				delete nextOutbox.studies[remote.studyId];
			}
			if (localIndex === -1) continue;
			removeIds.push(remote.studyId);
			fetchIds.delete(remote.studyId);
			nextStudies = nextStudies.filter((s) => s.id !== remote.studyId);
			const prefix = `${remote.studyId}:`;
			nextProgress = Object.fromEntries(
				Object.entries(nextProgress).filter(([key]) => !key.startsWith(prefix))
			);
			nextOutbox = dropOutboxStudyCards(nextOutbox, remote.studyId);
			continue;
		}

		if (localIndex !== -1) updates.push(remote);
		else if (!pending?.deleted) fetchIds.add(remote.studyId);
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
