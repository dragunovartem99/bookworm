import type { RemoteStudy, SyncedStudy } from "./sync-types";
import type { Study } from "./types";

// Local study additions, title updates and deletions (as tombstones) since the
// last acknowledged sync.
export function collectDirtyStudies(options: {
	studies: Study[];
	syncedStudies: Record<string, SyncedStudy>;
}): RemoteStudy[] {
	const localIds = new Set(options.studies.map((s) => s.id));
	const batch: RemoteStudy[] = [];

	for (const study of options.studies) {
		const synced = options.syncedStudies[study.id];
		if (synced && synced.title === study.title) continue;
		batch.push({
			studyId: study.id,
			title: truncateTitle(study.title || study.id),
			color: synced?.color ?? "white",
			chapterId: synced?.chapterId ?? "",
			deleted: false,
		});
	}

	for (const [studyId, synced] of Object.entries(options.syncedStudies)) {
		if (!localIds.has(studyId)) batch.push({ ...synced, studyId, deleted: true });
	}

	return batch;
}

export function applySyncStudies(options: {
	serverStudies: RemoteStudy[];
	localStudies: Study[];
	syncedStudies: Record<string, SyncedStudy>;
}): { syncedStudies: Record<string, SyncedStudy>; removeIds: string[]; fetchIds: string[] } {
	const syncedStudies = { ...options.syncedStudies };
	const localIds = new Set(options.localStudies.map((s) => s.id));
	const removeIds: string[] = [];
	const fetchIds: string[] = [];

	for (const remote of options.serverStudies) {
		if (remote.deleted) {
			delete syncedStudies[remote.studyId];
			if (localIds.has(remote.studyId)) removeIds.push(remote.studyId);
		} else {
			syncedStudies[remote.studyId] = {
				title: remote.title,
				color: remote.color,
				chapterId: remote.chapterId,
			};
			if (!localIds.has(remote.studyId)) fetchIds.push(remote.studyId);
		}
	}

	return { syncedStudies, removeIds, fetchIds };
}

// Studies the server knows about that we have not downloaded yet (e.g. after a
// failed fetch or a manual sync retry).
export function missingStudyIds(options: {
	studies: Study[];
	syncedStudies: Record<string, SyncedStudy>;
}): string[] {
	const localIds = new Set(options.studies.map((s) => s.id));
	return Object.keys(options.syncedStudies).filter((id) => !localIds.has(id));
}

function truncateTitle(title: string): string {
	const bytes = new TextEncoder().encode(title);
	if (bytes.length <= 500) return title;
	return new TextDecoder().decode(bytes.slice(0, 500)).replace(/\uFFFD$/u, "");
}
