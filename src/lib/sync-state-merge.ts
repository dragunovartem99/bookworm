import { cardReviewMs } from "./scheduler";
import { applyRemoteStudyUpdates } from "./study-updates";
import { applyStudyRemovals, mergeIncomingProgress } from "./sync-apply";
import { sameStats } from "./sync-stats";
import type { RemoteStudy } from "./sync-types";
import type { CardProgress, PersistedState, UserStats } from "./types";

function applyProgressTombstones(
	progress: Record<string, CardProgress>,
	tombstones: Record<string, number>
): Record<string, CardProgress> {
	let next = progress;
	for (const [key, deletedAt] of Object.entries(tombstones)) {
		const local = next[key];
		if (!local || deletedAt < cardReviewMs(local)) continue;
		if (next === progress) next = { ...progress };
		delete next[key];
	}
	return next;
}

export function mergeSyncState({
	state,
	progress,
	progressTombstones = {},
	studyUpdates = [],
	removeIds,
	stats,
}: {
	state: PersistedState;
	progress: Record<string, CardProgress>;
	progressTombstones?: Record<string, number>;
	studyUpdates?: RemoteStudy[];
	removeIds: string[];
	stats?: UserStats;
}): { next: PersistedState; activeStudyRemoved: boolean } {
	const withRemovals = applyStudyRemovals({
		studies: state.studies,
		progress: state.progress,
		removeIds,
	});
	const withoutDeleted = applyProgressTombstones(withRemovals.progress, progressTombstones);
	const nextProgress = mergeIncomingProgress({ current: withoutDeleted, incoming: progress });
	const nextStudies = applyRemoteStudyUpdates(withRemovals.studies, studyUpdates);
	const nextStats = stats === undefined || sameStats(state.stats, stats) ? state.stats : stats;
	const changed =
		nextStudies !== state.studies ||
		nextProgress !== state.progress ||
		nextStudies.length !== withRemovals.studies.length ||
		nextStats !== state.stats;

	if (!changed) return { next: state, activeStudyRemoved: false };

	return {
		next: {
			...state,
			studies: nextStudies,
			progress: nextProgress,
			...(nextStats ? { stats: nextStats } : {}),
		},
		activeStudyRemoved: removeIds.includes(state.activeStudyId ?? ""),
	};
}
