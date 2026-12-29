import { applyReviewReward } from "./gamification";
import {
	cardToRemote,
	putOutboxCard,
	putOutboxReset,
	putOutboxStats,
	removeOutboxCards,
} from "./outbox";
import type { Outbox } from "./outbox";
import { reviewCard } from "./scheduler";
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
	let nextOutbox = putOutboxCard({ outbox, entry: cardToRemote({ cardKey: key, card }) });
	if (stats !== state.stats) nextOutbox = putOutboxStats({ outbox: nextOutbox, stats });
	return {
		state: { ...state, progress: { ...state.progress, [key]: card }, stats },
		outbox: nextOutbox,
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
	const resetAt = Math.max(now, (outbox.resets[prefix]?.value.resetAt ?? 0) + 1);
	const progress = Object.fromEntries(
		Object.entries(state.progress).filter(([key]) => !key.startsWith(prefix))
	);
	// The server applies the scope reset to every existing card and rejects any
	// later-arriving offline review with reviewedAt <= resetAt. We only drop
	// redundant local outbox entries covered by this reset.
	const nextOutbox = putOutboxReset({
		outbox: removeOutboxCards({
			outbox,
			keep: (key, card) => !key.startsWith(prefix) || card.reviewedAt > resetAt,
		}),
		entry: { prefix, resetAt },
	});

	return { state: { ...state, progress }, outbox: nextOutbox };
}
