import { cardToRemote, remoteToCard, sameRemoteCard } from "./outbox";
import type { Outbox } from "./outbox";
import { cardReviewMs } from "./scheduler";
import type { RemoteCard, RemoteReset } from "./sync-types";
import type { CardProgress } from "./types";

function coveringResetAt(resets: Map<string, number>, cardKey: string): number | undefined {
	const firstColon = cardKey.indexOf(":");
	if (firstColon === -1) return undefined;
	const secondColon = cardKey.indexOf(":", firstColon + 1);
	const studyPrefix = cardKey.slice(0, firstColon + 1);
	const chapterPrefix = secondColon === -1 ? undefined : cardKey.slice(0, secondColon + 1);
	const studyReset = resets.get(studyPrefix);
	const chapterReset = chapterPrefix ? resets.get(chapterPrefix) : undefined;
	if (studyReset === undefined) return chapterReset;
	if (chapterReset === undefined) return studyReset;
	return Math.max(studyReset, chapterReset);
}

export function applyServerResets({
	progress,
	outbox,
	serverResets,
}: {
	progress: Record<string, CardProgress>;
	outbox: Outbox;
	serverResets: RemoteReset[];
}): { progress: Record<string, CardProgress>; outbox: Outbox } {
	if (serverResets.length === 0) return { progress, outbox };
	const byPrefix = new Map(serverResets.map((reset) => [reset.prefix, reset.resetAt]));
	let progressChanged = false;
	let outboxChanged = false;
	const nextProgress: Record<string, CardProgress> = {};
	for (const [key, card] of Object.entries(progress)) {
		const resetAt = coveringResetAt(byPrefix, key);
		if (resetAt !== undefined && cardReviewMs(card) <= resetAt) progressChanged = true;
		else nextProgress[key] = card;
	}

	const nextCards: Outbox["cards"] = {};
	for (const [key, entry] of Object.entries(outbox.cards)) {
		const resetAt = coveringResetAt(byPrefix, key);
		if (resetAt !== undefined && entry.value.reviewedAt <= resetAt) outboxChanged = true;
		else nextCards[key] = entry;
	}

	return {
		progress: progressChanged ? nextProgress : progress,
		outbox: outboxChanged ? { ...outbox, cards: nextCards } : outbox,
	};
}

// Last-write-wins by reviewedAt against both local progress and pending outbox
// rows (including tombstones). Server response rows are authoritative on ties.
export function applyServerProgress({
	progress,
	outbox,
	serverCards,
}: {
	progress: Record<string, CardProgress>;
	outbox: Outbox;
	serverCards: RemoteCard[];
}): { progress: Record<string, CardProgress>; outbox: Outbox } {
	let nextProgress = progress;
	let nextOutbox = outbox;

	for (const remote of serverCards) {
		const key = remote.cardKey;
		const pending = nextOutbox.cards[key];
		if (pending && pending.value.reviewedAt > remote.reviewedAt) continue;

		if (pending) {
			const cards = { ...nextOutbox.cards };
			delete cards[key];
			nextOutbox = { ...nextOutbox, cards };
		}

		const local = nextProgress[key];
		if (remote.deleted) {
			if (local && cardReviewMs(local) > remote.reviewedAt) continue;
			if (local) {
				const next = { ...nextProgress };
				delete next[key];
				nextProgress = next;
			}
			continue;
		}

		if (local && cardReviewMs(local) > remote.reviewedAt) continue;
		if (local && sameRemoteCard({ a: cardToRemote({ cardKey: key, card: local }), b: remote }))
			continue;
		nextProgress = { ...nextProgress, [key]: remoteToCard(remote) };
	}

	return { progress: nextProgress, outbox: nextOutbox };
}
