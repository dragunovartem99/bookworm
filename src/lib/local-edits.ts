import { applyReviewReward } from "./gamification";
import { cardTombstone, cardToRemote, putOutboxCard } from "./outbox";
import type { Outbox } from "./outbox";
import { cardReviewMs, reviewCard } from "./scheduler";
import type { PersistedState, ReviewResult } from "./types";

export type LocalSnapshot = { state: PersistedState; outbox: Outbox };

export function reviewLocalCard({
	state,
	outbox,
	key,
	result,
	now = new Date(),
}: {
	state: PersistedState;
	outbox: Outbox;
	key: string;
	result: ReviewResult;
	now?: Date;
}): LocalSnapshot {
	const card = reviewCard({ progress: state.progress[key], result, now });
	const stats = applyReviewReward({ stats: state.stats, result, now });
	return {
		state: { ...state, progress: { ...state.progress, [key]: card }, stats },
		outbox: { ...putOutboxCard(outbox, cardToRemote(key, card)), stats },
	};
}

export function resetLocalProgress({
	state,
	outbox,
	studyId,
	chapterId,
	now = Date.now(),
}: {
	state: PersistedState;
	outbox: Outbox;
	studyId: string;
	chapterId?: string;
	now?: number;
}): LocalSnapshot {
	const prefix = chapterId ? `${studyId}:${chapterId}:` : `${studyId}:`;
	const resetAt = Math.max(now, (outbox.resets?.[prefix] ?? 0) + 1);
	const progress = { ...state.progress };
	for (const [key, card] of Object.entries(state.progress)) {
		if (!key.startsWith(prefix)) continue;
		outbox = putOutboxCard(
			outbox,
			cardTombstone(outbox.cards[key], key, Math.max(resetAt, cardReviewMs(card) + 1))
		);
		delete progress[key];
	}
	return {
		state: { ...state, progress },
		outbox: { ...outbox, resets: { ...outbox.resets, [prefix]: resetAt } },
	};
}
