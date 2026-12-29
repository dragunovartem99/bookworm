import type { RemoteCard } from "./sync-types";
import type { CardProgress } from "./types";

const MAX_CARD_KEY_LENGTH = 512;

function reviewedMs(card?: CardProgress): number {
	return card ? Date.parse(card.lastReviewed ?? "") || Date.parse(card.due) || 0 : 0;
}

function sameCard(a: CardProgress, b?: CardProgress): boolean {
	if (!b) return false;
	return (
		Date.parse(a.due) === Date.parse(b.due) &&
		a.interval === b.interval &&
		a.reviews === b.reviews &&
		a.lapses === b.lapses &&
		reviewedMs(a) === reviewedMs(b)
	);
}

function cardToRemote(cardKey: string, card: CardProgress): RemoteCard {
	const reviewedAt = reviewedMs(card);
	return {
		cardKey,
		dueAt: Date.parse(card.due) || reviewedAt,
		interval: Math.max(0, Math.round(card.interval)),
		reviews: Math.max(0, Math.round(card.reviews)),
		lapses: Math.max(0, Math.round(card.lapses)),
		reviewedAt,
	};
}

function remoteToCard(remote: RemoteCard): CardProgress {
	return {
		due: new Date(remote.dueAt).toISOString(),
		interval: remote.interval,
		reviews: remote.reviews,
		lapses: remote.lapses,
		lastReviewed: new Date(remote.reviewedAt).toISOString(),
	};
}

// Cards changed locally since the last acknowledged sync.
export function collectDirtyProgress(options: {
	progress: Record<string, CardProgress>;
	syncedProgress: Record<string, CardProgress>;
}): RemoteCard[] {
	const dirty: RemoteCard[] = [];
	for (const [key, card] of Object.entries(options.progress)) {
		if (key.length > MAX_CARD_KEY_LENGTH) continue;
		if (!sameCard(card, options.syncedProgress[key])) dirty.push(cardToRemote(key, card));
	}
	return dirty;
}

// Merges the server's delta into local progress and advances the synced mirror
// only for rows the server confirmed (returned or kept as already known).
export function applySyncProgress(options: {
	localProgress: Record<string, CardProgress>;
	syncedProgress: Record<string, CardProgress>;
	serverProgress: RemoteCard[];
	pushedKeys: ReadonlySet<string>;
}): { progress: Record<string, CardProgress>; syncedProgress: Record<string, CardProgress> } {
	const progress = { ...options.localProgress };
	const syncedProgress = { ...options.syncedProgress };
	const returned = new Map(options.serverProgress.map((card) => [card.cardKey, card]));

	for (const key of options.pushedKeys) {
		const confirmed = returned.get(key);
		if (confirmed) {
			const card = remoteToCard(confirmed);
			if (!progress[key] || reviewedMs(card) >= reviewedMs(progress[key])) {
				progress[key] = card;
			}
			syncedProgress[key] = card;
		} else if (progress[key]) {
			syncedProgress[key] = progress[key];
		} else {
			delete syncedProgress[key];
		}
	}

	for (const remote of options.serverProgress) {
		if (options.pushedKeys.has(remote.cardKey)) continue;
		const local = progress[remote.cardKey];
		if (!local || remote.reviewedAt > reviewedMs(local)) {
			progress[remote.cardKey] = remoteToCard(remote);
		}
		syncedProgress[remote.cardKey] = progress[remote.cardKey]!;
	}

	return { progress, syncedProgress };
}
