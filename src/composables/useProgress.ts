import type { ComputedRef, Ref } from "vue";

import { moveProgressKey } from "../lib/card-path";
import { applyReviewReward } from "../lib/gamification";
import { eligibleReplies, needsReplyReview } from "../lib/replies";
import { reviewCard } from "../lib/scheduler";
import type {
	BoardColor,
	Chapter,
	PersistedState,
	RepertoireMove,
	Study,
	TrainingCard,
	TrainingPosition,
	ReviewResult,
} from "../lib/types";

export function useProgress({
	state,
	study,
	currentChapter,
	selectedColor,
}: {
	state: Ref<PersistedState>;
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
}) {
	function keyFor(move: RepertoireMove) {
		return moveProgressKey({
			studyId: study.value?.id ?? "",
			chapter: currentChapter.value,
			color: selectedColor.value,
			moveId: move.id,
		});
	}

	function progressForMove(move: RepertoireMove) {
		return state.value.progress[keyFor(move)];
	}

	function progressFor(card: TrainingCard) {
		return progressForMove(card.move);
	}

	function isMoveNew(move: RepertoireMove) {
		return !state.value.progress[keyFor(move)];
	}

	function hasUnseenMoves(position: TrainingPosition) {
		return position.moves.some(isMoveNew);
	}

	function reviewMove({ move, result }: { move: RepertoireMove; result: ReviewResult }) {
		const now = new Date();
		const key = keyFor(move);
		state.value.progress = {
			...state.value.progress,
			[key]: reviewCard({ progress: state.value.progress[key], result, now }),
		};
		state.value.stats = applyReviewReward({ stats: state.value.stats, result, now });
	}

	function eligibleMoves(position: TrainingPosition) {
		return eligibleReplies({ position, isMoveNew, progressForMove });
	}

	function needsReview(move: RepertoireMove) {
		return needsReplyReview({ move, progressForMove });
	}

	return { progressFor, isMoveNew, needsReview, hasUnseenMoves, eligibleMoves, reviewMove };
}
