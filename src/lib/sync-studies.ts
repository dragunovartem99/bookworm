import { studyUpdatedMs } from "./study-updates";
import type { RemoteStudy, SyncedStudy } from "./sync-types";
import type { Study } from "./types";

export { studyUpdatedMs } from "./study-updates";

export function collectDirtyStudies(options: {
	studies: Study[];
	syncedStudies: Record<string, SyncedStudy>;
	now?: number;
}): RemoteStudy[] {
	const now = options.now ?? Date.now();
	const localIds = new Set(options.studies.map((s) => s.id));
	const batch: RemoteStudy[] = [];

	for (const study of options.studies) {
		const synced = options.syncedStudies[study.id];
		const title = truncateTitle(study.title || study.id);
		const localUpdated = studyUpdatedMs(study);
		if (synced && synced.title === title) continue;

		batch.push({
			studyId: study.id,
			title,
			color: synced?.color ?? "white",
			chapterId: synced?.chapterId ?? "",
			deleted: false,
			updatedAt: synced
				? Math.max(localUpdated, (synced.updatedAt ?? 0) + 1)
				: localUpdated || now,
		});
	}

	for (const [studyId, synced] of Object.entries(options.syncedStudies)) {
		if (localIds.has(studyId)) continue;
		batch.push({
			studyId,
			title: synced.title,
			color: synced.color,
			chapterId: synced.chapterId,
			deleted: true,
			updatedAt: Math.max(now, (synced.updatedAt ?? 0) + 1),
		});
	}
	return batch;
}

export function applySyncStudies(options: {
	serverStudies: RemoteStudy[];
	localStudies: Study[];
	syncedStudies: Record<string, SyncedStudy>;
}): {
	syncedStudies: Record<string, SyncedStudy>;
	removeIds: string[];
	fetchIds: string[];
	studyUpdates: RemoteStudy[];
} {
	const syncedStudies = { ...options.syncedStudies };
	const localIds = new Set(options.localStudies.map((s) => s.id));
	const removeIds: string[] = [];
	const fetchIds: string[] = [];
	const studyUpdates: RemoteStudy[] = [];

	for (const remote of options.serverStudies) {
		if (remote.deleted) {
			delete syncedStudies[remote.studyId];
			if (localIds.has(remote.studyId)) removeIds.push(remote.studyId);
			continue;
		}
		syncedStudies[remote.studyId] = {
			title: remote.title,
			color: remote.color,
			chapterId: remote.chapterId,
			updatedAt: remote.updatedAt ?? 0,
		};
		if (localIds.has(remote.studyId)) studyUpdates.push(remote);
		else fetchIds.push(remote.studyId);
	}

	return { syncedStudies, removeIds, fetchIds, studyUpdates };
}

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
