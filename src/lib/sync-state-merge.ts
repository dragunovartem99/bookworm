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

function mergeEpochResetState({
	state,
	progress,
	studies,
	stats,
}: {
	state: PersistedState;
	progress: Record<string, CardProgress>;
	studies: PersistedState["studies"];
	stats?: UserStats;
}): { next: PersistedState; activeStudyRemoved: boolean } {
	const { stats: _droppedStats, ...rest } = state;
	return {
		next: {
			...rest,
			progress,
			studies,
			...(stats ? { stats } : {}),
		},
		activeStudyRemoved: false,
	};
}

export function mergeSyncState({
	state,
	progress,
	progressTombstones = {},
	studyUpdates = [],
	removeIds,
	stats,
	epochReset = false,
}: {
	state: PersistedState;
	progress: Record<string, CardProgress>;
	progressTombstones?: Record<string, number>;
	studyUpdates?: RemoteStudy[];
	removeIds: string[];
	stats?: UserStats;
	epochReset?: boolean;
}): { next: PersistedState; activeStudyRemoved: boolean } {
	const withRemovals = applyStudyRemovals({
		studies: state.studies,
		progress: state.progress,
		removeIds,
	});
	const nextStudies = applyRemoteStudyUpdates(withRemovals.studies, studyUpdates);

	if (epochReset) return mergeEpochResetState({ state, progress, studies: nextStudies, stats });

	const withoutDeleted = applyProgressTombstones(withRemovals.progress, progressTombstones);
	const nextProgress = mergeIncomingProgress({ current: withoutDeleted, incoming: progress });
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
