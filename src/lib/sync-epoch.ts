import type { PullFn } from "./sync-batch-round";
import { remoteToCard } from "./sync-merge";
import type { RemoteCard, RemoteStudy, SyncMirror, SyncResponse, SyncedStudy } from "./sync-types";
import type { CardProgress, UserStats } from "./types";

export type EpochResetResult = {
	progress: Record<string, CardProgress>;
	stats?: UserStats;
	mirror: SyncMirror;
	removeIds: string[];
	studyUpdates: RemoteStudy[];
	fetchIds: string[];
	progressTombstones: Record<string, number>;
	epochReset: true;
};

type EpochCheck =
	| { kind: "reset"; reset: EpochResetResult }
	| { kind: "ok"; epoch?: string; initialPull?: SyncResponse };

export function isEpochReset({
	mirrorEpoch,
	serverEpoch,
}: {
	mirrorEpoch?: string;
	serverEpoch?: string;
}): boolean {
	return Boolean(mirrorEpoch && serverEpoch && mirrorEpoch !== serverEpoch);
}

export async function checkServerEpoch(options: {
	mirror: SyncMirror;
	sessionToken: string;
	pull?: PullFn;
}): Promise<EpochCheck> {
	const { pull } = options;
	if (!pull) return { kind: "ok" };

	const probe = await pull({ sessionToken: options.sessionToken, since: options.mirror.cursor });
	if (isEpochReset({ mirrorEpoch: options.mirror.epoch, serverEpoch: probe.epoch })) {
		const reset = await buildEpochReset({
			pull,
			sessionToken: options.sessionToken,
			...(probe.epoch ? { serverEpoch: probe.epoch } : {}),
		});
		return { kind: "reset", reset };
	}

	return {
		kind: "ok",
		...(probe.epoch ? { epoch: probe.epoch } : {}),
		...(options.mirror.cursor === 0 ? { initialPull: probe } : {}),
	};
}

// A new server epoch means the server database was dropped and recreated. Adopt
// the fresh server snapshot; downloaded studies stay and re-sync without history.
async function buildEpochReset({
	pull,
	sessionToken,
	serverEpoch,
}: {
	pull: PullFn;
	sessionToken: string;
	serverEpoch?: string;
}): Promise<EpochResetResult> {
	const fresh: SyncResponse = await pull({ sessionToken, since: 0 });
	const progress: Record<string, CardProgress> = {};
	const syncedProgress: Record<string, RemoteCard> = {};
	for (const card of fresh.progress) {
		syncedProgress[card.cardKey] = card;
		if (!card.deleted) progress[card.cardKey] = remoteToCard(card);
	}

	const epoch = fresh.epoch ?? serverEpoch;
	const mirror: SyncMirror = {
		cursor: fresh.seq,
		syncedProgress,
		syncedStudies: syncedStudiesFromRemote(fresh.studies),
		...(epoch ? { epoch } : {}),
		...(fresh.stats ? { syncedStats: { ...fresh.stats } } : {}),
	};

	return {
		progress,
		...(fresh.stats ? { stats: { ...fresh.stats } } : {}),
		mirror,
		removeIds: [],
		studyUpdates: [],
		fetchIds: [],
		progressTombstones: {},
		epochReset: true,
	};
}

function syncedStudiesFromRemote(studies: RemoteStudy[]): Record<string, SyncedStudy> {
	const synced: Record<string, SyncedStudy> = {};
	for (const study of studies) {
		if (study.deleted) continue;
		synced[study.studyId] = {
			title: study.title,
			color: study.color,
			chapterId: study.chapterId,
			updatedAt: study.updatedAt ?? 0,
		};
	}
	return synced;
}
