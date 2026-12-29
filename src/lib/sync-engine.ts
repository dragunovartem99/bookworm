import { applyEngineResponse } from "./sync-response-apply";
import type { EngineSnapshot } from "./sync-response-apply";
import type { SyncPush, SyncResponse } from "./sync-types";

export type PushFn = (options: { sessionToken: string; body: SyncPush }) => Promise<SyncResponse>;

export type RunSyncEngineOptions = {
	sessionToken: string;
	cursor: number;
	epoch?: string;
	getCurrent: () => EngineSnapshot;
	applyRound: (next: EngineSnapshot) => void;
	push: PushFn;
};

export type SyncEngineResult = {
	cursor: number;
	epoch?: string;
	fetchIds: string[];
	removeIds: string[];
};

const MAX_BATCHES_PER_ROUND = 25;

function isOutboxEmpty(snapshot: EngineSnapshot): boolean {
	const { studies, cards, stats } = snapshot.outbox;
	return (
		Object.keys(studies).length === 0 && Object.keys(cards).length === 0 && stats === undefined
	);
}

export async function runSyncEngine(options: RunSyncEngineOptions): Promise<SyncEngineResult> {
	let cursor = options.cursor;
	let epoch = options.epoch;
	const fetchIds = new Set<string>();
	const removeIds = new Set<string>();

	const drain = async (round: number): Promise<void> => {
		if (round >= MAX_BATCHES_PER_ROUND) return;
		const snapshot = options.getCurrent();
		const studies = Object.values(snapshot.outbox.studies).slice(0, 500);
		const progress = Object.values(snapshot.outbox.cards).slice(0, 5000);
		const stats = snapshot.outbox.stats;
		const sent: Pick<SyncPush, "studies" | "progress" | "stats"> = { studies, progress, stats };
		const response = await options.push({
			sessionToken: options.sessionToken,
			body: { since: cursor, studies, progress, ...(stats ? { stats } : {}) },
		});

		const epochChanged = Boolean(epoch && response.epoch && epoch !== response.epoch);
		const applied = applyEngineResponse({
			latest: options.getCurrent(),
			response,
			sent,
			epochChanged,
		});
		options.applyRound(applied.next);
		for (const id of applied.removeIds) {
			removeIds.add(id);
			fetchIds.delete(id);
		}
		for (const id of applied.fetchIds) {
			if (!removeIds.has(id)) fetchIds.add(id);
		}

		cursor = response.seq;
		epoch = response.epoch ?? epoch;
		if (!isOutboxEmpty(applied.next)) await drain(round + 1);
	};

	await drain(0);
	return {
		cursor,
		...(epoch ? { epoch } : {}),
		fetchIds: [...fetchIds],
		removeIds: [...removeIds],
	};
}
