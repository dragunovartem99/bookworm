import type { RemoteCard, RemoteStudy, SyncPush, SyncResponse } from "./sync-types";
import type { UserStats } from "./types";

type WithSeq<T> = T & { seq: number };

const strip = <T>({ seq: _seq, ...rest }: WithSeq<T>): T => rest as T;

export type TestSyncServer = ReturnType<typeof createSyncTestServer>;

// Mirrors Go store.Sync: seq cursor, LWW by reviewedAt/updatedAt, study tombstones
// bumping card reviewed_at, winner echoes, read-only empty POSTs and database epoch.
export function createSyncTestServer() {
	let seq = 0;
	let generation = 1;
	let epoch = "epoch-1";
	let stats: UserStats | undefined;
	const studies = new Map<string, WithSeq<RemoteStudy>>();
	const cards = new Map<string, WithSeq<RemoteCard>>();
	const calls = { push: 0 };

	function push({ body }: { sessionToken: string; body: SyncPush }): Promise<SyncResponse> {
		calls.push++;
		const isEmpty = body.studies.length === 0 && body.progress.length === 0 && !body.stats;
		if (isEmpty) {
			const since = Math.min(body.since, seq);
			return Promise.resolve(snapshot(since, seq, true));
		}

		const batchSeq = ++seq;
		const nowMs = Date.now();
		const losingStudies: string[] = [];
		const losingCards: string[] = [];

		for (const study of body.studies) {
			const prev = studies.get(study.studyId);
			const updatedAt = study.updatedAt || nowMs;
			const row = { ...study, updatedAt };
			if (prev && updatedAt < (prev.updatedAt ?? 0)) {
				losingStudies.push(study.studyId);
				continue;
			}
			studies.set(study.studyId, { ...row, seq: batchSeq });
			if (study.deleted) {
				const prefix = `${study.studyId}:`;
				for (const [key, card] of cards) {
					if (key.startsWith(prefix) && !card.deleted) {
						cards.set(key, {
							...card,
							deleted: true,
							reviewedAt: Math.max(card.reviewedAt, updatedAt),
							seq: batchSeq,
						});
					}
				}
			}
		}

		for (const card of body.progress) {
			const prev = cards.get(card.cardKey);
			if (prev && card.reviewedAt < prev.reviewedAt) losingCards.push(card.cardKey);
			else cards.set(card.cardKey, { ...card, seq: batchSeq });
		}
		if (body.stats && (!stats || body.stats.updatedAt >= stats.updatedAt))
			stats = { ...body.stats };

		const result = snapshot(Math.min(body.since, batchSeq - 1), batchSeq, true);
		const seenStudies = new Set(result.studies.map((s) => s.studyId));
		for (const id of losingStudies) {
			const row = studies.get(id);
			if (row && !seenStudies.has(id)) result.studies.push(strip(row));
		}
		const seenCards = new Set(result.progress.map((c) => c.cardKey));
		for (const key of losingCards) {
			const row = cards.get(key);
			if (row && !seenCards.has(key)) result.progress.push(strip(row));
		}
		return Promise.resolve(result);
	}

	function snapshot(since: number, currentSeq: number, includeStats: boolean): SyncResponse {
		return {
			seq: currentSeq,
			epoch,
			studies: [...studies.values()].filter((s) => s.seq > since).map((row) => strip(row)),
			progress: [...cards.values()].filter((c) => c.seq > since).map((row) => strip(row)),
			...(includeStats && stats ? { stats: { ...stats } } : {}),
		};
	}

	return {
		calls,
		get seq() {
			return seq;
		},
		get epoch() {
			return epoch;
		},
		resetDatabase() {
			seq = 0;
			stats = undefined;
			studies.clear();
			cards.clear();
			epoch = `epoch-${++generation}`;
		},
		push,
	};
}
