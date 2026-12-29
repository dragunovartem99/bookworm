import type { RemoteStudy } from "./sync-types";
import type { Study } from "./types";

export function studyUpdatedMs(study: Study): number {
	return Date.parse(study.updatedAt ?? study.importedAt) || 0;
}

export function studyTitle(study: Study): string {
	const title = study.title || study.id;
	const bytes = new TextEncoder().encode(title);
	if (bytes.length <= 500) return title;
	return new TextDecoder().decode(bytes.slice(0, 500)).replace(/\uFFFD$/u, "");
}

export function applyRemoteStudyUpdates(studies: Study[], updates: RemoteStudy[]): Study[] {
	const byId = new Map(updates.filter((s) => s.updatedAt).map((s) => [s.studyId, s]));
	let next = studies;
	for (let i = 0; i < studies.length; i++) {
		const local = studies[i]!;
		const remote = byId.get(local.id);
		if (!remote?.updatedAt || remote.updatedAt < studyUpdatedMs(local)) continue;
		if (local.title === remote.title && studyUpdatedMs(local) === remote.updatedAt) continue;
		if (next === studies) next = [...studies];
		next[i] = {
			...local,
			title: remote.title,
			updatedAt: new Date(remote.updatedAt).toISOString(),
		};
	}
	return next;
}
