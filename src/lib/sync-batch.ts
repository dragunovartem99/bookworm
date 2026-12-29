import { createBatchContext, drainBatchRounds } from "./sync-batch-context";
import type { PullFn, PushFn } from "./sync-batch-round";
import { resolveSyncBaseline } from "./sync-bootstrap";
import { checkServerEpoch } from "./sync-epoch";
import { collectDirtyProgress } from "./sync-merge";
import { collectDirtyStudies, missingStudyIds } from "./sync-studies";
import type { RemoteStudy, SyncMirror } from "./sync-types";
import type { CardProgress, Study, UserStats } from "./types";

export type SyncBatchResult = {
	epochReset?: boolean;
	progress: Record<string, CardProgress>;
	progressTombstones: Record<string, number>;
	studyUpdates: RemoteStudy[];
	stats?: UserStats;
	mirror: SyncMirror;
	removeIds: string[];
	fetchIds: string[];
};

export type RunSyncBatchOptions = {
	sessionToken: string;
	progress: Record<string, CardProgress>;
	studies: Study[];
	stats?: UserStats;
	mirror: SyncMirror;
	retryMissing?: boolean;
	now?: number;
	push: PushFn;
	pull?: PullFn;
};

export async function runSyncBatch(options: RunSyncBatchOptions): Promise<SyncBatchResult> {
	const epoch = await checkServerEpoch(options);
	if (epoch.kind === "reset") return epoch.reset;

	const boot = await resolveSyncBaseline({
		...options,
		...(epoch.initialPull ? { initialPull: epoch.initialPull } : {}),
	});
	if (epoch.epoch) boot.mirror = { ...boot.mirror, epoch: epoch.epoch };
	const cards = collectDirtyProgress({
		progress: boot.progress,
		syncedProgress: boot.mirror.syncedProgress,
		now: options.now,
	});
	const studies = collectDirtyStudies({
		studies: boot.studies,
		syncedStudies: boot.mirror.syncedStudies,
		now: options.now,
	});
	const rounds = Math.max(1, Math.ceil(cards.length / 5000), Math.ceil(studies.length / 500));
	const context = createBatchContext(options, boot);

	await drainBatchRounds(context, cards, studies, 0, rounds);
	if (options.retryMissing) {
		for (const id of missingStudyIds({
			studies: boot.studies,
			syncedStudies: context.mirror.syncedStudies,
		})) {
			if (!context.removeIds.has(id)) context.fetchIds.add(id);
		}
	}
	return {
		progress: context.currentProgress,
		progressTombstones: Object.fromEntries(context.tombstones),
		studyUpdates: [...context.updatesById.values()],
		...(context.currentStats ? { stats: context.currentStats } : {}),
		mirror: context.mirror,
		removeIds: [...context.removeIds],
		fetchIds: [...context.fetchIds],
	};
}

export type { PullFn, PushFn };
