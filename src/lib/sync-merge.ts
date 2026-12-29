import { cardReviewMs } from "./scheduler";
import type { RemoteCard } from "./sync-types";
import type { CardProgress } from "./types";

const MAX_CARD_KEY_LENGTH = 2048;

function sameRemote(a: RemoteCard, b: RemoteCard): boolean {
	return (
		a.dueAt === b.dueAt &&
		a.interval === b.interval &&
		a.reviews === b.reviews &&
		a.lapses === b.lapses &&
		a.reviewedAt === b.reviewedAt &&
		Boolean(a.deleted) === Boolean(b.deleted)
	);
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

// Dirty cards plus reset/deleted cards (in the mirror but missing locally).
export function collectDirtyProgress(options: {
	progress: Record<string, CardProgress>;
	syncedProgress: Record<string, RemoteCard>;
	now?: number;
}): RemoteCard[] {
	const now = options.now ?? Date.now();
	const dirty: RemoteCard[] = [];

	for (const [key, card] of Object.entries(options.progress)) {
		if (key.length > MAX_CARD_KEY_LENGTH) continue;
		const remote = cardToRemote(key, card);
		const prev = options.syncedProgress[key];
		if (
			!prev ||
			(prev.deleted ? remote.reviewedAt > prev.reviewedAt : !sameRemote(prev, remote))
		) {
			dirty.push(remote);
		}
	}

	for (const [key, prev] of Object.entries(options.syncedProgress)) {
		if (prev.deleted || key in options.progress) continue;
		dirty.push({ ...prev, deleted: true, reviewedAt: Math.max(now, prev.reviewedAt + 1) });
	}
	return dirty;
}

// The mirror always advances to server-confirmed rows (winners echoed for losing
// pushes and tombstones). Newer local in-flight edits stay dirty for the next round.
export function applySyncProgress(options: {
	localProgress: Record<string, CardProgress>;
	syncedProgress: Record<string, RemoteCard>;
	serverProgress: RemoteCard[];
}): { progress: Record<string, CardProgress>; syncedProgress: Record<string, RemoteCard> } {
	const progress = { ...options.localProgress };
	const syncedProgress = { ...options.syncedProgress };

	for (const remote of options.serverProgress) {
		syncedProgress[remote.cardKey] = remote;
		const localMs = cardReviewMs(progress[remote.cardKey]);
		if (remote.deleted) {
			if (progress[remote.cardKey] && remote.reviewedAt >= localMs)
				delete progress[remote.cardKey];
		} else if (!progress[remote.cardKey] || remote.reviewedAt >= localMs) {
			progress[remote.cardKey] = remoteToCard(remote);
		}
	}

	return { progress, syncedProgress };
}
