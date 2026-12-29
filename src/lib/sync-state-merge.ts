import { applyStudyRemovals, mergeIncomingProgress } from "./sync-apply";
import { sameStats } from "./sync-stats";
import type { CardProgress, PersistedState, UserStats } from "./types";

export function mergeSyncState({
	state,
	progress,
	removeIds,
	stats,
}: {
	state: PersistedState;
	progress: Record<string, CardProgress>;
	removeIds: string[];
	stats?: UserStats;
}): { next: PersistedState; activeStudyRemoved: boolean } {
	const withRemovals = applyStudyRemovals({
		studies: state.studies,
		progress: state.progress,
		removeIds,
	});
	const nextProgress = mergeIncomingProgress({
		current: withRemovals.progress,
		incoming: progress,
	});
	const nextStats = sameStats(state.stats, stats) ? state.stats : stats;
	const studiesChanged = withRemovals.studies.length !== state.studies.length;

	if (!studiesChanged && nextProgress === state.progress && nextStats === state.stats) {
		return { next: state, activeStudyRemoved: false };
	}

	const next: PersistedState = {
		...state,
		studies: withRemovals.studies,
		progress: nextProgress,
		...(nextStats ? { stats: nextStats } : {}),
	};

	return { next, activeStudyRemoved: removeIds.includes(state.activeStudyId ?? "") };
}
