import type { ComputedRef, Ref } from "vue";

import type { BoardColor, Chapter, PersistedState, Study } from "../lib/types";
import { useProgress } from "./useProgress";
import { useQueue } from "./useQueue";
import { useTraining } from "./useTraining";
import { useTrainingBoard } from "./useTrainingBoard";

export function useTrainingController({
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
	const { progressFor, isMoveNew, needsReview, hasUnseenMoves, reviewMove } = useProgress({
		state,
		study,
		currentChapter,
		selectedColor,
	});
	const {
		cards,
		stats: queueStats,
		upcomingReviewText,
		hasNextScheduledCard,
		nextCard: nextTrainingCard,
	} = useQueue({ currentChapter, selectedColor, progressFor });
	const training = useTraining({
		study,
		currentChapter,
		selectedColor,
		cards,
		reviewMove,
		isMoveNew,
		hasUnseenMoves,
		nextCard: nextTrainingCard,
	});
	const board = useTrainingBoard({
		currentChapter,
		currentPosition: training.currentPosition,
		status: training.status,
		isMoveNew,
		needsReview,
		targetMove: training.targetMove,
	});

	return {
		status: training.status,
		statusMessage: training.statusMessage,
		currentPosition: training.currentPosition,
		resetKey: training.resetKey,
		animationDuration: training.animationDuration,
		queue: {
			stats: queueStats,
			sessionReviews: training.sessionReviews,
			upcomingReviewText,
			hasNextScheduledCard,
		},
		board: {
			canMove: board.canMove,
			isFork: board.isFork,
			branchesVisible: board.branchesVisible,
			traceMoves: board.traceMoves,
			currentLineLabel: board.currentLineLabel,
			branchLabel: board.branchLabel,
			currentComment: board.currentComment,
			traceElement: board.traceElement,
			continuation: {
				boardFen: board.boardFen,
				boardDests: board.boardDests,
				canMove: board.canMove,
				canPremove: training.canPremove,
				premove: training.premove,
				setPremove: training.setPremove,
				clearPremove: training.clearPremove,
				lastMove: board.lastMove,
				hintArrows: board.hintArrows,
			},
		},
		actions: {
			restartTraining: training.restartTraining,
			playMove: training.playMove,
			revealMove: training.revealMove,
			nextCard: training.nextCard,
			practiceAnyway: training.practiceAnyway,
			toggleBranches: board.toggleBranches,
		},
	};
}
