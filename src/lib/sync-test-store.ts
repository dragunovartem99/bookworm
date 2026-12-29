import { appendWinningRows, coveringReset, stripSeq } from "./sync-test-store-helpers";
import type { WithSeq } from "./sync-test-store-helpers";
import type { RemoteCard, RemoteReset, RemoteStudy, SyncPush, SyncResponse } from "./sync-types";
import type { UserStats } from "./types";

export class SyncTestStore {
	seq = 0;
	epoch = "epoch-1";
	stats?: UserStats;
	studies = new Map<string, WithSeq<RemoteStudy>>();
	cards = new Map<string, WithSeq<RemoteCard>>();
	resets = new Map<string, number>();
	private generation = 1;

	resetDatabase() {
		this.seq = 0;
		this.stats = undefined;
		this.studies.clear();
		this.cards.clear();
		this.resets.clear();
		this.epoch = `epoch-${++this.generation}`;
	}

	apply(body: SyncPush): SyncResponse {
		const isEmpty =
			body.studies.length === 0 &&
			body.progress.length === 0 &&
			body.resets.length === 0 &&
			!body.stats;
		if (isEmpty) return this.snapshot(Math.min(body.since, this.seq), this.seq);
		const batchSeq = ++this.seq;
		const losingStudies: string[] = [];
		const losingCards: string[] = [];
		for (const study of body.studies) {
			const prev = this.studies.get(study.studyId);
			const updatedAt = study.updatedAt || Date.now();
			if (prev && updatedAt < prev.updatedAt) {
				losingStudies.push(study.studyId);
				continue;
			}
			this.studies.set(study.studyId, { ...study, updatedAt, seq: batchSeq });
			if (study.deleted) this.tombstoneStudyCards(study.studyId, updatedAt, batchSeq);
		}
		for (const reset of body.resets) this.applyReset(reset, batchSeq);
		const currentResets = this.allResets();
		for (const input of body.progress) {
			let card = input;
			if (!card.deleted) {
				const resetAt = coveringReset(currentResets, card.cardKey);
				if (resetAt !== undefined && resetAt >= card.reviewedAt)
					card = { ...card, deleted: true, reviewedAt: resetAt };
			}
			const prev = this.cards.get(card.cardKey);
			if (prev && card.reviewedAt < prev.reviewedAt) losingCards.push(card.cardKey);
			else this.cards.set(card.cardKey, { ...card, seq: batchSeq });
		}
		if (body.stats && (!this.stats || body.stats.updatedAt >= this.stats.updatedAt))
			this.stats = { ...body.stats };
		const result = this.snapshot(Math.min(body.since, batchSeq - 1), batchSeq);
		appendWinningRows(result.studies, losingStudies, this.studies, (s) => s.studyId);
		appendWinningRows(result.progress, losingCards, this.cards, (c) => c.cardKey);
		return result;
	}

	private tombstoneStudyCards(studyId: string, at: number, seq: number) {
		for (const [key, card] of this.cards)
			if (key.startsWith(`${studyId}:`) && !card.deleted)
				this.cards.set(key, {
					...card,
					deleted: true,
					reviewedAt: Math.max(card.reviewedAt, at),
					seq,
				});
	}

	private applyReset(reset: RemoteReset, seq: number) {
		if ((this.resets.get(reset.prefix) ?? -1) > reset.resetAt) return;
		this.resets.set(reset.prefix, reset.resetAt);
		for (const [key, card] of this.cards)
			if (key.startsWith(reset.prefix) && !card.deleted && card.reviewedAt <= reset.resetAt)
				this.cards.set(key, { ...card, deleted: true, reviewedAt: reset.resetAt, seq });
	}

	allResets(): RemoteReset[] {
		return [...this.resets]
			.map(([prefix, resetAt]) => ({ prefix, resetAt }))
			.toSorted((a, b) => a.prefix.localeCompare(b.prefix));
	}

	snapshot(since: number, currentSeq: number): SyncResponse {
		return {
			seq: currentSeq,
			epoch: this.epoch,
			studies: [...this.studies.values()]
				.filter((s) => s.seq > since)
				.map((r) => stripSeq(r)),
			progress: [...this.cards.values()].filter((c) => c.seq > since).map((r) => stripSeq(r)),
			resets: this.allResets(),
			...(this.stats ? { stats: { ...this.stats } } : {}),
		};
	}
}
