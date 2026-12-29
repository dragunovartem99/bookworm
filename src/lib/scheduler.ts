import type { BoardColor, CardProgress, ReviewResult } from "./types";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export function cardKey({
	studyId,
	chapterId,
	color,
	moveId,
}: {
	studyId: string;
	chapterId: string;
	color: BoardColor;
	moveId: string;
}): string {
	return [studyId, chapterId, color, moveId].join(":");
}

export function cardReviewMs(card?: CardProgress): number {
	return card ? Date.parse(card.lastReviewed ?? "") || Date.parse(card.due) || 0 : 0;
}

export function isDue({
	progress,
	now = new Date(),
}: {
	progress?: CardProgress;
	now?: Date;
}): boolean {
	if (!progress) return false;
	return new Date(progress.due).getTime() <= now.getTime();
}

export function reviewCard({
	progress,
	result,
	now = new Date(),
}: {
	progress?: CardProgress;
	result: ReviewResult;
	now?: Date;
}): CardProgress {
	if (result === "failed") {
		return {
			due: now.toISOString(),
			interval: 0,
			reviews: (progress?.reviews ?? 0) + 1,
			lapses: (progress?.lapses ?? 0) + 1,
			lastReviewed: now.toISOString(),
		};
	}

	if (result === "guided") {
		return {
			due: new Date(now.getTime() + 10 * MINUTE).toISOString(),
			interval: 0,
			reviews: progress?.reviews ?? 0,
			lapses: progress?.lapses ?? 0,
			lastReviewed: now.toISOString(),
		};
	}

	// Only graduated review cards (interval > 0) keep their deadline and interval
	// on early extra practice. Learning cards graduate immediately on unaided
	// recall, otherwise they earn recall points while stuck in learning.
	if (progress && progress.interval > 0 && !isDue({ progress, now })) {
		return { ...progress, lastReviewed: now.toISOString() };
	}

	const interval = progress?.interval ? Math.max(1, Math.round(progress.interval * 2)) : 1;

	return {
		due: new Date(now.getTime() + interval * DAY).toISOString(),
		interval,
		reviews: (progress?.reviews ?? 0) + 1,
		lapses: progress?.lapses ?? 0,
		lastReviewed: now.toISOString(),
	};
}

export function nextDue({
	cards,
	now = new Date(),
}: {
	cards: CardProgress[];
	now?: Date;
}): Date | undefined {
	const future = cards
		.map((card) => new Date(card.due).getTime())
		.filter((due) => due > now.getTime())
		.toSorted((a, b) => a - b);

	return future[0] ? new Date(future[0]) : undefined;
}
