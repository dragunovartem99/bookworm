import { applySyncProgress, collectDirtyProgress } from "./sync-merge";
import { applySyncStats, collectDirtyStats } from "./sync-stats";
import { applySyncStudies, collectDirtyStudies, missingStudyIds } from "./sync-studies";
import type { SyncMirror, SyncPush, SyncResponse } from "./sync-types";
import type { CardProgress, Study, UserStats } from "./types";

const CARD_CHUNK = 5000;
const STUDY_CHUNK = 500;

type PushFn = (options: { sessionToken: string; body: SyncPush }) => Promise<SyncResponse>;

export type SyncBatchResult = {
	progress: Record<string, CardProgress>;
	stats?: UserStats;
	mirror: SyncMirror;
	removeIds: string[];
	fetchIds: string[];
};

export async function runSyncBatch(options: {
	sessionToken: string;
	progress: Record<string, CardProgress>;
	studies: Study[];
	stats?: UserStats;
	mirror: SyncMirror;
	retryMissing?: boolean;
	push: PushFn;
}): Promise<SyncBatchResult> {
	const { sessionToken, progress, studies, push } = options;
	let currentProgress = progress;
	let currentStats = options.stats;
	let mirror = options.mirror;
	const removeIds = new Set<string>();
	const fetchIds = new Set<string>();

	const dirtyCards = collectDirtyProgress({
		progress,
		syncedProgress: mirror.syncedProgress,
	});
	const dirtyStudies = collectDirtyStudies({ studies, syncedStudies: mirror.syncedStudies });
	const rounds = Math.max(
		1,
		Math.ceil(dirtyCards.length / CARD_CHUNK),
		Math.ceil(dirtyStudies.length / STUDY_CHUNK)
	);

	for (let i = 0; i < rounds; i++) {
		const batchStudies = dirtyStudies.slice(i * STUDY_CHUNK, (i + 1) * STUDY_CHUNK);
		const batchCards = dirtyCards.slice(i * CARD_CHUNK, (i + 1) * CARD_CHUNK);
		const dirtyStats = collectDirtyStats({
			stats: currentStats,
			syncedStats: mirror.syncedStats,
		});
		const response = await push({
			sessionToken,
			body: {
				since: mirror.cursor,
				studies: batchStudies,
				progress: batchCards,
				stats: dirtyStats,
			},
		});
		const mergedStats = applySyncStats({
			localStats: currentStats,
			syncedStats: mirror.syncedStats,
			serverStats: response.stats,
			pushed: dirtyStats !== undefined,
		});
		currentStats = mergedStats.stats;

		const mergedProgress = applySyncProgress({
			localProgress: currentProgress,
			syncedProgress: mirror.syncedProgress,
			serverProgress: response.progress,
			pushedKeys: new Set(batchCards.map((c) => c.cardKey)),
		});
		currentProgress = mergedProgress.progress;

		const mergedStudies = applySyncStudies({
			serverStudies: response.studies,
			localStudies: studies,
			syncedStudies: mirror.syncedStudies,
		});
		for (const id of mergedStudies.removeIds) removeIds.add(id);
		for (const id of mergedStudies.fetchIds) fetchIds.add(id);

		mirror = {
			cursor: response.seq,
			syncedProgress: mergedProgress.syncedProgress,
			syncedStudies: mergedStudies.syncedStudies,
			syncedStats: mergedStats.syncedStats,
		};
	}

	if (options.retryMissing) {
		for (const id of missingStudyIds({ studies, syncedStudies: mirror.syncedStudies })) {
			if (!removeIds.has(id)) fetchIds.add(id);
		}
	}

	return {
		progress: currentProgress,
		stats: currentStats,
		mirror,
		removeIds: [...removeIds],
		fetchIds: [...fetchIds],
	};
}
