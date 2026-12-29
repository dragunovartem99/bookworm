import type { RemoteCard, RemoteStudy, SyncPush, SyncResponse } from "./sync-types";
import type { UserStats } from "./types";

type WithSeq<T> = T & { seq: number };

const strip = <T>({ seq: _seq, ...rest }: WithSeq<T>): T => rest as T;

// Mirrors Go store.Sync semantics (seq cursor, LWW, tombstones, winner echo).
export function createSyncTestServer() {
	let seq = 0;
	let generation = 1;
	let epoch = "epoch-1";
	let stats: UserStats | undefined;
	const studies = new Map<string, WithSeq<RemoteStudy>>();
	const cards = new Map<string, WithSeq<RemoteCard>>();
	const calls = { pull: 0, push: 0 };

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
		push: async ({ body }: { sessionToken: string; body: SyncPush }): Promise<SyncResponse> => {
			calls.push++;
			if (body.studies.length > 0 || body.progress.length > 0 || body.stats) seq++;
			for (const study of body.studies) {
				const prev = studies.get(study.studyId);
				const updatedAt = study.updatedAt || Date.now();
				if (prev && updatedAt < (prev.updatedAt ?? 0)) continue;
				studies.set(study.studyId, { ...study, updatedAt, seq });
				if (study.deleted) {
					for (const [key, card] of cards) {
						if (key.startsWith(`${study.studyId}:`))
							cards.set(key, { ...card, deleted: true, seq });
					}
				}
			}
			for (const card of body.progress) {
				const prev = cards.get(card.cardKey);
				if (!prev || card.reviewedAt >= prev.reviewedAt)
					cards.set(card.cardKey, { ...card, seq });
			}
			if (body.stats && (!stats || body.stats.updatedAt >= stats.updatedAt))
				stats = { ...body.stats };

			const studyMap = new Map(
				[...studies.values()]
					.filter((s) => s.seq > body.since)
					.map((s) => [s.studyId, strip(s)])
			);
			for (const s of body.studies) {
				const row = studies.get(s.studyId);
				if (row) studyMap.set(s.studyId, strip(row));
			}
			const cardMap = new Map(
				[...cards.values()]
					.filter((c) => c.seq > body.since)
					.map((c) => [c.cardKey, strip(c)])
			);
			for (const c of body.progress) {
				const row = cards.get(c.cardKey);
				if (row) cardMap.set(c.cardKey, strip(row));
			}
			return {
				seq,
				epoch,
				studies: [...studyMap.values()],
				progress: [...cardMap.values()],
				...(stats ? { stats: { ...stats } } : {}),
			};
		},
		pull: async ({ since }: { sessionToken: string; since: number }): Promise<SyncResponse> => {
			calls.pull++;
			return {
				seq,
				epoch,
				studies: [...studies.values()].filter((s) => s.seq > since).map(strip),
				progress: [...cards.values()].filter((c) => c.seq > since).map(strip),
				...(stats ? { stats: { ...stats } } : {}),
			};
		},
	};
}
