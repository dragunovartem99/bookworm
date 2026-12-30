import { isDue } from "./scheduler";
import type { CardProgress, TrainingCard } from "./types";

type QueueOptions = {
	cards: TrainingCard[];
	progressFor: (card: TrainingCard) => CardProgress | undefined;
	now: Date;
};

export type QueueStats = {
	new: number;
	learning: number;
	dueReview: number;
	recalledPercent: number;
	freshPercent: number;
	dueReviewPercent: number;
};

export function getQueueStats({ cards, progressFor, now }: QueueOptions): QueueStats {
	let newCards = 0;
	let learning = 0;
	let dueReview = 0;
	let recalled = 0;

	for (const card of cards) {
		const progress = progressFor(card);

		if (!progress) {
			newCards += 1;
			continue;
		}

		if (progress.interval === 0) {
			learning += 1;
			continue;
		}

		recalled += 1;
		if (isDue({ progress, now })) dueReview += 1;
	}

	return {
		new: newCards,
		learning,
		dueReview,
		recalledPercent: cards.length > 0 ? Math.round((recalled / cards.length) * 100) : 0,
		freshPercent: cards.length > 0 ? ((recalled - dueReview) / cards.length) * 100 : 0,
		dueReviewPercent: cards.length > 0 ? (dueReview / cards.length) * 100 : 0,
	};
}

// Same order as the queue stat tiles: due reviews, learning cards, then new cards.
// Extra practice (force) falls back to already-introduced cards, least recently reviewed first.
function priorityOf(progress: CardProgress | undefined, now: Date): number {
	if (progress && progress.interval === 0) return 1;
	if (!progress) return 2;
	return isDue({ progress, now }) ? 0 : 3;
}

export function pickNextCard({
	cards,
	progressFor,
	force,
	now,
}: QueueOptions & { force: boolean }): TrainingCard | undefined {
	const candidates = cards.map((card) => ({ card, progress: progressFor(card) }));
	const hasProgress = candidates.some(({ progress }) => progress);
	const pool = candidates.filter(({ progress }) => {
		if (!force) return !progress || progress.interval === 0 || isDue({ progress, now });
		return hasProgress ? Boolean(progress) : true;
	});

	return pool.toSorted((a, b) => {
		const aRank = priorityOf(a.progress, now);
		const rankDiff = aRank - priorityOf(b.progress, now);
		if (rankDiff !== 0) return rankDiff;
		if (!a.progress || !b.progress) return a.card.order - b.card.order;

		if (aRank === 3) {
			const lastA = a.progress.lastReviewed ?? a.progress.due;
			const lastB = b.progress.lastReviewed ?? b.progress.due;
			return lastA.localeCompare(lastB) || a.card.order - b.card.order;
		}

		return a.progress.due.localeCompare(b.progress.due) || a.card.order - b.card.order;
	})[0]?.card;
}
