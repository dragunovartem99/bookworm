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

// Failed moves still in learning come first, then guided learning (FIFO), then due reviews, then new cards.
function priorityOf(progress?: CardProgress) {
	if (!progress) return 3;
	if (progress.interval === 0) return progress.lapses > 0 ? 0 : 1;
	return 2;
}

export function pickNextCard({
	cards,
	progressFor,
	force,
	now,
}: QueueOptions & { force: boolean }): TrainingCard | undefined {
	const candidates = cards.map((card) => ({ card, progress: progressFor(card) }));
	const pool = candidates.filter(({ progress }) => {
		return force || !progress || progress.interval === 0 || isDue({ progress, now });
	});

	return pool.toSorted((a, b) => {
		const rankDiff = priorityOf(a.progress) - priorityOf(b.progress);
		if (rankDiff !== 0) return rankDiff;

		if (!a.progress || !b.progress) return a.card.order - b.card.order;

		return a.progress.due.localeCompare(b.progress.due) || a.card.order - b.card.order;
	})[0]?.card;
}
