import { cardTombstone, putOutboxCard } from "./outbox";
import type { Outbox } from "./outbox";
import { withoutOrphanedStudyProgress } from "./progress-reset";
import { cardReviewMs } from "./scheduler";
import type { CardProgress, Study } from "./types";

// Drops progress for moves removed from the study tree and queues per-card
// tombstones for only those pruned keys so other devices drop them too.
export function pruneStudyCards({
	progress,
	outbox,
	study,
	now,
}: {
	progress: Record<string, CardProgress>;
	outbox: Outbox;
	study: Study;
	now: number;
}): { progress: Record<string, CardProgress>; outbox: Outbox } {
	const nextProgress = withoutOrphanedStudyProgress({ progress, study });
	let nextOutbox = outbox;
	for (const [key, card] of Object.entries(progress)) {
		if (key in nextProgress) continue;
		nextOutbox = putOutboxCard({
			outbox: nextOutbox,
			entry: cardTombstone({
				prev: nextOutbox.cards[key]?.value,
				key,
				now: Math.max(now, cardReviewMs(card) + 1),
			}),
		});
	}
	return { progress: nextProgress, outbox: nextOutbox };
}
