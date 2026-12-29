import { applyRemoteStudyUpdates } from "./study-updates";
import { applyStudyRemovals } from "./sync-apply";
import type { PullFn } from "./sync-batch-round";
import { applySyncProgress } from "./sync-merge";
import { applySyncStats } from "./sync-stats";
import { applySyncStudies } from "./sync-studies";
import type { SyncMirror, SyncResponse } from "./sync-types";
import type { CardProgress, Study, UserStats } from "./types";

export type Baseline = {
	progress: Record<string, CardProgress>;
	studies: Study[];
	stats?: UserStats;
	mirror: SyncMirror;
	removeIds: string[];
	fetchIds: string[];
	studyUpdates: SyncResponse["studies"];
};

// A client with cursor 0 may still have an old local folder (e.g. after storage
// loss). Pull before computing dirty rows so server tombstones win over stale
// local studies instead of being resurrected by the first POST.
export async function reconcileInitialPull(options: {
	sessionToken: string;
	progress: Record<string, CardProgress>;
	studies: Study[];
	stats?: UserStats;
	pull: PullFn;
}): Promise<Baseline> {
	const initial = await options.pull({ sessionToken: options.sessionToken, since: 0 });
	const studyMerge = applySyncStudies({
		serverStudies: initial.studies,
		localStudies: options.studies,
		syncedStudies: {},
	});
	const afterRemovals = applyStudyRemovals({
		studies: options.studies,
		progress: options.progress,
		removeIds: studyMerge.removeIds,
	});
	const progressMerge = applySyncProgress({
		localProgress: afterRemovals.progress,
		syncedProgress: {},
		serverProgress: initial.progress,
	});
	const statsMerge = applySyncStats({ localStats: options.stats, serverStats: initial.stats });

	return {
		progress: progressMerge.progress,
		studies: applyRemoteStudyUpdates(afterRemovals.studies, studyMerge.studyUpdates),
		...(statsMerge.stats ? { stats: statsMerge.stats } : {}),
		mirror: {
			cursor: initial.seq,
			syncedProgress: progressMerge.syncedProgress,
			syncedStudies: studyMerge.syncedStudies,
			...(statsMerge.syncedStats ? { syncedStats: statsMerge.syncedStats } : {}),
		},
		removeIds: studyMerge.removeIds,
		fetchIds: studyMerge.fetchIds,
		studyUpdates: studyMerge.studyUpdates,
	};
}
