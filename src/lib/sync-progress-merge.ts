import { cardTombstone, cardToRemote, putOutboxCard, remoteToCard, sameRemoteCard } from "./outbox";
import type { Outbox } from "./outbox";
import { cardReviewMs } from "./scheduler";
import type { RemoteCard } from "./sync-types";
import type { CardProgress } from "./types";

function matchingResetPrefix(
	outbox: Outbox,
	key: string,
	reviewedAt: number
): [string, number] | undefined {
	for (const [prefix, resetAt] of Object.entries(outbox.resets ?? {})) {
		if (key.startsWith(prefix) && resetAt >= reviewedAt) return [prefix, resetAt];
	}
	return undefined;
}

function applyResetCleanup(outbox: Outbox): Outbox {
	const prefixes = Object.keys(outbox.resets ?? {});
	if (prefixes.length === 0) return outbox;
	const active = Object.entries(outbox.resets ?? {}).filter(
		([prefix]) => !Object.keys(outbox.cards).some((key) => key.startsWith(prefix))
	);
	return active.length === prefixes.length
		? outbox
		: { ...outbox, resets: Object.fromEntries(active) };
}

function tombstoneOrDeleteLocal(
	key: string,
	local: CardProgress | undefined,
	reviewedAt: number,
	progress: Record<string, CardProgress>
) {
	if (local && reviewedAt >= cardReviewMs(local)) {
		const next = { ...progress };
		delete next[key];
		return next;
	}
	return progress;
}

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
	for (const remote of serverCards) {
		const key = remote.cardKey;
		const local = nextProgress[key];
		const pending = outbox.cards[key];
		const reset = matchingResetPrefix(outbox, key, remote.reviewedAt);

		if (reset) {
			const [, resetAt] = reset;
			if (!remote.deleted) {
				outbox = putOutboxCard(
					outbox,
					cardTombstone(pending, key, Math.max(resetAt, remote.reviewedAt + 1))
				);
			}
			nextProgress = tombstoneOrDeleteLocal(key, local, resetAt, nextProgress);
			continue;
		}

		if (remote.deleted) {
			if (pending && !pending.deleted && pending.reviewedAt >= remote.reviewedAt) continue;
			if (local && cardReviewMs(local) > remote.reviewedAt) {
				if (!pending) outbox = putOutboxCard(outbox, cardToRemote(key, local));
				continue;
			}
			nextProgress = tombstoneOrDeleteLocal(key, local, remote.reviewedAt, nextProgress);
			continue;
		}

		if (pending?.deleted && pending.reviewedAt >= remote.reviewedAt) continue;
		if (!local || cardReviewMs(local) <= remote.reviewedAt) {
			if (local && sameRemoteCard(cardToRemote(key, local), remote)) continue;
			if (nextProgress === progress) nextProgress = { ...progress };
			nextProgress[key] = remoteToCard(remote);
		}
	}
	return { progress: nextProgress, outbox: applyResetCleanup(outbox) };
}
