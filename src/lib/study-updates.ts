import { putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import type { RemoteStudy } from "./sync-types";
import type { BoardColor, PersistedState, Study } from "./types";

export function studyUpdatedMs(study: Study): number {
	return Date.parse(study.updatedAt ?? study.importedAt) || 0;
}

export function studyTitle(study: Study): string {
	const title = study.title || study.id;
	const bytes = new TextEncoder().encode(title);
	if (bytes.length <= 500) return title;
	return new TextDecoder().decode(bytes.slice(0, 500)).replace(/\uFFFD$/u, "");
}

export function updateLocalStudyColor({
	state,
	outbox,
	studyId,
	color,
	now = Date.now(),
}: {
	state: PersistedState;
	outbox: Outbox;
	studyId: string;
	color: BoardColor;
	now?: number;
}): { state: PersistedState; outbox: Outbox } {
	const study = state.studies.find((item) => item.id === studyId);
	if (!study) return { state, outbox };
	const prevUpdated = outbox.studies[studyId]?.value.updatedAt ?? 0;
	const updatedAt = Math.max(now, studyUpdatedMs(study) + 1, prevUpdated + (prevUpdated ? 1 : 0));
	const updatedStudy: Study = {
		...study,
		color,
		updatedAt: new Date(updatedAt).toISOString(),
	};
	const nextOutbox = putOutboxStudy({
		outbox,
		entry: {
			studyId,
			title: studyTitle(study),
			color,
			deleted: false,
			updatedAt,
		},
	});
	return {
		state: {
			...state,
			studies: state.studies.map((item) => (item.id === studyId ? updatedStudy : item)),
			preferences: { ...state.preferences, color },
		},
		outbox: nextOutbox,
	};
}

export function applyRemoteStudyUpdates(studies: Study[], updates: RemoteStudy[]): Study[] {
	const byId = new Map(updates.filter((s) => s.updatedAt).map((s) => [s.studyId, s]));
	let next = studies;
	for (let i = 0; i < studies.length; i++) {
		const local = studies[i]!;
		const remote = byId.get(local.id);
		if (!remote?.updatedAt || remote.updatedAt < studyUpdatedMs(local)) continue;
		const color = remote.color ?? local.color ?? "white";
		if (
			local.title === remote.title &&
			(local.color ?? "white") === color &&
			studyUpdatedMs(local) === remote.updatedAt
		)
			continue;
		if (next === studies) next = [...studies];
		next[i] = {
			...local,
			title: remote.title,
			color,
			updatedAt: new Date(remote.updatedAt).toISOString(),
		};
	}
	return next;
}
