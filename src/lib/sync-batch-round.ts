import { applySyncProgress } from "./sync-merge";
import { applySyncStats, collectDirtyStats } from "./sync-stats";
import { applySyncStudies } from "./sync-studies";
import type { RemoteCard, RemoteStudy, SyncMirror, SyncPush, SyncResponse } from "./sync-types";
import type { CardProgress, Study, UserStats } from "./types";

export type PushFn = (options: { sessionToken: string; body: SyncPush }) => Promise<SyncResponse>;
export type PullFn = (options: { sessionToken: string; since: number }) => Promise<SyncResponse>;

export type BatchContext = {
	sessionToken: string;
	baselineStudies: Study[];
	currentProgress: Record<string, CardProgress>;
	currentStats?: UserStats;
	mirror: SyncMirror;
	removeIds: Set<string>;
	fetchIds: Set<string>;
	updatesById: Map<string, RemoteStudy>;
	tombstones: Map<string, number>;
	push: PushFn;
	pull?: PullFn;
};

export function applyRoundResponse(context: BatchContext, response: SyncResponse): void {
	const mergedStats = applySyncStats({
		localStats: context.currentStats,
		syncedStats: context.mirror.syncedStats,
		serverStats: response.stats,
	});
	context.currentStats = mergedStats.stats;

	const mergedProgress = applySyncProgress({
		localProgress: context.currentProgress,
		syncedProgress: context.mirror.syncedProgress,
		serverProgress: response.progress,
	});
	context.currentProgress = mergedProgress.progress;
	for (const card of response.progress) {
		if (card.deleted) context.tombstones.set(card.cardKey, card.reviewedAt);
		else context.tombstones.delete(card.cardKey);
	}

	const mergedStudies = applySyncStudies({
		serverStudies: response.studies,
		localStudies: context.baselineStudies,
		syncedStudies: context.mirror.syncedStudies,
	});
	for (const id of mergedStudies.removeIds) context.removeIds.add(id);
	for (const id of mergedStudies.fetchIds) context.fetchIds.add(id);
	for (const update of mergedStudies.studyUpdates)
		context.updatesById.set(update.studyId, update);

	context.mirror = {
		cursor: response.seq,
		syncedProgress: mergedProgress.syncedProgress,
		syncedStudies: mergedStudies.syncedStudies,
		...(mergedStats.syncedStats ? { syncedStats: mergedStats.syncedStats } : {}),
		...(response.epoch || context.mirror.epoch
			? { epoch: response.epoch ?? context.mirror.epoch }
			: {}),
	};
}

export async function runBatchRound(
	context: BatchContext,
	dirtyCards: RemoteCard[],
	dirtyStudies: RemoteStudy[],
	index: number
) {
	const batchStudies = dirtyStudies.slice(index * 500, (index + 1) * 500);
	const batchCards = dirtyCards.slice(index * 5000, (index + 1) * 5000);
	const dirtyStats = collectDirtyStats({
		stats: context.currentStats,
		syncedStats: context.mirror.syncedStats,
	});
	const pull = context.pull;
	const isPull =
		pull !== undefined &&
		batchStudies.length === 0 &&
		batchCards.length === 0 &&
		dirtyStats === undefined;
	const response =
		isPull && pull
			? await pull({ sessionToken: context.sessionToken, since: context.mirror.cursor })
			: await context.push({
					sessionToken: context.sessionToken,
					body: {
						since: context.mirror.cursor,
						studies: batchStudies,
						progress: batchCards,
						stats: dirtyStats,
					},
				});
	applyRoundResponse(context, response);
}
