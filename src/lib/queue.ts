import { isDue } from "./scheduler";
import type { CardProgress, TrainingCard } from "./types";

type QueueOptions = {
	cards: TrainingCard[];
	progressFor: (card: TrainingCard) => CardProgress | undefined;
	now: Date;
};

export function getQueueStats({ cards, progressFor, now }: QueueOptions) {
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
	};
}

export function pickNextCard({
	cards,
	progressFor,
	force,
	now,
}: QueueOptions & { force: boolean }): TrainingCard | undefined {
	const candidates = cards.map((card) => ({ card, progress: progressFor(card) }));
	const hasNew = candidates.some(({ progress }) => !progress);
	const pool = candidates.filter(({ progress }) => {
		if (force || !progress) return true;
		return isDue({ progress, now }) || (!hasNew && progress.interval === 0);
	});

	return pool.toSorted((a, b) => {
		if (!a.progress && !b.progress) {
			return a.card.order - b.card.order;
		}

		if (!a.progress) return 1;
		if (!b.progress) return -1;

		const aDate = force ? (a.progress.lastReviewed ?? "") : a.progress.due;
		const bDate = force ? (b.progress.lastReviewed ?? "") : b.progress.due;
		return aDate.localeCompare(bDate) || a.card.order - b.card.order;
	})[0]?.card;
}

export function hasDueCards({ cards, progressFor, now }: QueueOptions): boolean {
	return cards.some((card) => {
		const progress = progressFor(card);
		return progress !== undefined && isDue({ progress, now });
	});
}
