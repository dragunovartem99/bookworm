import { cardReviewMs } from "./scheduler";
import type { RemoteCard, RemoteStudy } from "./sync-types";
import type { CardProgress, UserStats } from "./types";

export type Outbox = {
	studies: Record<string, RemoteStudy>;
	cards: Record<string, RemoteCard>;
	stats?: UserStats;
	// Prefix reset watermarks (prefix -> reset timestamp) kept until tombstones ack.
	resets?: Record<string, number>;
};

export const MAX_CARD_KEY_LENGTH = 2048;

export function emptyOutbox(): Outbox {
	return { studies: {}, cards: {} };
}

export function cardToRemote(cardKey: string, card: CardProgress): RemoteCard {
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

export function sameRemoteCard(a: RemoteCard, b: RemoteCard): boolean {
	return (
		a.dueAt === b.dueAt &&
		a.interval === b.interval &&
		a.reviews === b.reviews &&
		a.lapses === b.lapses &&
		a.reviewedAt === b.reviewedAt &&
		Boolean(a.deleted) === Boolean(b.deleted)
	);
}

export function putOutboxCard(outbox: Outbox, entry: RemoteCard): Outbox {
	if (entry.cardKey.length > MAX_CARD_KEY_LENGTH) return outbox;
	return { ...outbox, cards: { ...outbox.cards, [entry.cardKey]: entry } };
}

export function putOutboxStudy(outbox: Outbox, entry: RemoteStudy): Outbox {
	return { ...outbox, studies: { ...outbox.studies, [entry.studyId]: entry } };
}

export function cardTombstone(prev: RemoteCard | undefined, key: string, now: number): RemoteCard {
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

export function dropOutboxStudyCards(outbox: Outbox, studyId: string): Outbox {
	const prefix = `${studyId}:`;
	const cards = Object.fromEntries(
		Object.entries(outbox.cards).filter(([key]) => !key.startsWith(prefix))
	);
	return { ...outbox, cards };
}
