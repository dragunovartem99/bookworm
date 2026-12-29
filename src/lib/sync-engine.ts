import type { OutboxEntry } from "./outbox";
import type { SentBatch } from "./sync-ack";
import { applyEngineResponse } from "./sync-response-apply";
import type { EngineSnapshot } from "./sync-response-apply";
import type { RemoteStudy, SyncPush, SyncResponse } from "./sync-types";

export type PushFn = (options: { sessionToken: string; body: SyncPush }) => Promise<SyncResponse>;

export type RunSyncEngineOptions = {
	sessionToken: string;
	cursor: number;
	epoch?: string;
	isActive?: () => boolean;
	getCurrent: () => EngineSnapshot;
	applyRound: (next: EngineSnapshot) => void;
	push: PushFn;
};

export type SyncEngineResult = {
	cursor: number;
	epoch?: string;
	cancelled: boolean;
	hasMore: boolean;
	fetchIds: string[];
	fetchStudies: RemoteStudy[];
	removeIds: string[];
};

const MAX_BATCHES_PER_ROUND = 25;

function isOutboxEmpty(snapshot: EngineSnapshot): boolean {
	const { studies, cards, resets, stats } = snapshot.outbox;
	return (
		Object.keys(studies).length === 0 &&
		Object.keys(cards).length === 0 &&
		Object.keys(resets).length === 0 &&
		stats === undefined
	);
}

function takeSlice<T>(record: Record<string, OutboxEntry<T>>, limit: number) {
	return Object.fromEntries(Object.entries(record).slice(0, limit));
}

function toWireBatch(sent: SentBatch): Pick<SyncPush, "studies" | "progress" | "resets" | "stats"> {
	return {
		studies: Object.values(sent.studies).map((entry) => entry.value),
		progress: Object.values(sent.cards).map((entry) => entry.value),
		resets: Object.values(sent.resets).map((entry) => entry.value),
		...(sent.stats ? { stats: sent.stats.value } : {}),
	};
}

export async function runSyncEngine(options: RunSyncEngineOptions): Promise<SyncEngineResult> {
	let cursor = options.cursor;
	let epoch = options.epoch;
	const fetchIds = new Set<string>();
	const remoteById = new Map<string, RemoteStudy>();
	const removeIds = new Set<string>();
	const isActive = options.isActive ?? (() => true);

	for (let round = 0; round < MAX_BATCHES_PER_ROUND && isActive(); round++) {
		const snapshot = options.getCurrent();
		const sent: SentBatch = {
			studies: takeSlice(snapshot.outbox.studies, 500),
			cards: takeSlice(snapshot.outbox.cards, 5000),
			resets: takeSlice(snapshot.outbox.resets, 500),
			...(snapshot.outbox.stats ? { stats: snapshot.outbox.stats } : {}),
		};
		const response = await options.push({
			sessionToken: options.sessionToken,
			body: { since: cursor, ...toWireBatch(sent) },
		});

		if (!isActive()) break;

		const epochChanged = Boolean(epoch && response.epoch && epoch !== response.epoch);
		const applied = applyEngineResponse({
			latest: options.getCurrent(),
			response,
			sent,
			epochChanged,
		});
		options.applyRound(applied.next);
		for (const study of response.studies) {
			if (!study.deleted) remoteById.set(study.studyId, study);
		}
		for (const id of applied.removeIds) {
			removeIds.add(id);
			fetchIds.delete(id);
			remoteById.delete(id);
		}
		for (const id of applied.fetchIds) {
			removeIds.delete(id);
			fetchIds.add(id);
		}

		cursor = response.seq;
		epoch = response.epoch ?? epoch;
		if (isOutboxEmpty(applied.next)) break;
	}

	return {
		cursor,
		...(epoch ? { epoch } : {}),
		cancelled: !isActive(),
		hasMore: !isOutboxEmpty(options.getCurrent()),
		fetchIds: [...fetchIds],
		fetchStudies: [...fetchIds].map((id) => remoteById.get(id)).filter((s) => s !== undefined),
		removeIds: [...removeIds],
	};
}
