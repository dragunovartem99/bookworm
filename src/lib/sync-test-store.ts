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
		const hasRowWrites = body.studies.length > 0 || body.progress.length > 0;
		const batchSeq = hasRowWrites ? ++this.seq : this.seq;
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
			if (study.deleted) {
				this.tombstoneStudyCards(study.studyId, updatedAt, batchSeq);
				this.applyReset({ prefix: `${study.studyId}:`, resetAt: updatedAt });
			}
		}
		for (const reset of body.resets) this.applyReset(reset);
		for (const input of body.progress) {
			const resetAt = coveringReset(this.allResets(), input.cardKey);
			if (resetAt !== undefined && input.reviewedAt <= resetAt) {
				losingCards.push(input.cardKey);
				continue;
			}
			const prev = this.cards.get(input.cardKey);
			if (prev && input.reviewedAt < prev.reviewedAt) losingCards.push(input.cardKey);
			else this.cards.set(input.cardKey, { ...input, seq: batchSeq });
		}
		if (body.stats && (!this.stats || body.stats.updatedAt >= this.stats.updatedAt))
			this.stats = { ...body.stats };
		const since = Math.min(body.since, batchSeq);
		const result = this.snapshot(since);
		appendWinningRows(result.studies, losingStudies, this.studies, (s) => s.studyId);
		appendWinningRows(result.progress, losingCards, this.cards, (c) => c.cardKey);
		result.progress = this.withoutResetCards(result.progress);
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

	private applyReset(reset: RemoteReset) {
		if ((this.resets.get(reset.prefix) ?? -1) > reset.resetAt) return;
		this.resets.set(reset.prefix, reset.resetAt);
	}

	private withoutResetCards(cards: RemoteCard[]): RemoteCard[] {
		const resets = this.allResets();
		return cards.filter((card) => {
			const resetAt = coveringReset(resets, card.cardKey);
			return resetAt === undefined || card.reviewedAt > resetAt;
		});
	}

	allResets(): RemoteReset[] {
		return [...this.resets]
			.map(([prefix, resetAt]) => ({ prefix, resetAt }))
			.toSorted((a, b) => a.prefix.localeCompare(b.prefix));
	}

	snapshot(since: number): SyncResponse {
		return {
			seq: this.seq,
			epoch: this.epoch,
			studies: [...this.studies.values()]
				.filter((s) => s.seq > since)
				.map((r) => stripSeq(r)),
			progress: this.withoutResetCards(
				[...this.cards.values()].filter((c) => c.seq > since).map((r) => stripSeq(r))
			),
			resets: this.allResets(),
			...(this.stats ? { stats: { ...this.stats } } : {}),
		};
	}
}
