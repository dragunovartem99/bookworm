import type { BatchContext } from "./sync-batch-round";
import { runBatchRound } from "./sync-batch-round";
import type { RemoteStudy, SyncPush } from "./sync-types";

export function createBatchContext(
	options: { sessionToken: string; push: BatchContext["push"]; pull?: BatchContext["pull"] },
	boot: {
		progress: BatchContext["currentProgress"];
		stats?: BatchContext["currentStats"];
		mirror: BatchContext["mirror"];
		studies: BatchContext["baselineStudies"];
		removeIds: string[];
		fetchIds: string[];
		studyUpdates: RemoteStudy[];
	}
): BatchContext {
	return {
		sessionToken: options.sessionToken,
		baselineStudies: boot.studies,
		currentProgress: boot.progress,
		...(boot.stats ? { currentStats: boot.stats } : {}),
		mirror: boot.mirror,
		removeIds: new Set(boot.removeIds),
		fetchIds: new Set(boot.fetchIds),
		updatesById: new Map(boot.studyUpdates.map((s) => [s.studyId, s])),
		tombstones: new Map(),
		push: options.push,
		...(options.pull ? { pull: options.pull } : {}),
	};
}

export async function drainBatchRounds(
	context: BatchContext,
	cards: SyncPush["progress"],
	studies: SyncPush["studies"],
	index: number,
	rounds: number
): Promise<void> {
	if (index >= rounds) return;
	await runBatchRound(context, cards, studies, index);
	return drainBatchRounds(context, cards, studies, index + 1, rounds);
}
