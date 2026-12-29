import { cardReviewMs } from "./scheduler";
import type { RemoteCard } from "./sync-types";
import type { CardProgress } from "./types";

export function cardToRemote({
	cardKey,
	card,
}: {
	cardKey: string;
	card: CardProgress;
}): RemoteCard {
	const reviewedAt = cardReviewMs(card);
	return {
		cardKey,
		dueAt: Date.parse(card.due) || reviewedAt,
		interval: Math.max(0, Math.round(card.interval)),
		reviews: Math.max(0, Math.round(card.reviews)),
		lapses: Math.max(0, Math.round(card.lapses)),
		reviewedAt,
		deleted: false,
	};
}

export function remoteToCard(remote: RemoteCard): CardProgress {
	return {
		due: new Date(remote.dueAt).toISOString(),
		interval: remote.interval,
		reviews: remote.reviews,
		lapses: remote.lapses,
		lastReviewed: new Date(remote.reviewedAt).toISOString(),
	};
}

export function sameRemoteCard({ a, b }: { a: RemoteCard; b: RemoteCard }): boolean {
	return (
		a.dueAt === b.dueAt &&
		a.interval === b.interval &&
		a.reviews === b.reviews &&
		a.lapses === b.lapses &&
		a.reviewedAt === b.reviewedAt &&
		a.deleted === b.deleted
	);
}

export function cardTombstone({
	prev,
	key,
	now,
}: {
	prev: RemoteCard | undefined;
	key: string;
	now: number;
}): RemoteCard {
	return {
		cardKey: key,
		dueAt: prev?.dueAt ?? 0,
		interval: prev?.interval ?? 0,
		reviews: prev?.reviews ?? 0,
		lapses: prev?.lapses ?? 0,
		reviewedAt: Math.max(now, (prev?.reviewedAt ?? 0) + 1),
		deleted: true,
	};
}
