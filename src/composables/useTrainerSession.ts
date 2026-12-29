import type { ComputedRef, Ref } from "vue";

import type { BoardColor, Chapter, PersistedState, Study } from "../lib/types";
import { useProgress } from "./useProgress";
import { useQueue } from "./useQueue";
import { useTraining } from "./useTraining";
import { useTrainingBoard } from "./useTrainingBoard";

export function useTrainerSession({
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
	const { progressFor, isMoveNew, needsReview, hasUnseenMoves, eligibleMoves, reviewMove } =
		useProgress({ state, study, currentChapter, selectedColor });
	const {
		cards,
		stats: queueStats,
		upcomingReviewText,
		reviewDueNow,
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
		eligibleMoves,
		nextCard: nextTrainingCard,
	});
	const board = useTrainingBoard({
		currentChapter,
		currentPosition: training.currentPosition,
		status: training.status,
		isMoveNew,
		needsReview,
		eligibleMoves,
	});

	return {
		queueStats,
		upcomingReviewText,
		reviewDueNow,
		cardIsReview: training.cardIsReview,
		sessionReviews: training.sessionReviews,
		status: training.status,
		statusMessage: training.statusMessage,
		currentPosition: training.currentPosition,
		resetKey: training.resetKey,
		restartTraining: training.restartTraining,
		playMove: training.playMove,
		revealMove: training.revealMove,
		nextCard: training.nextCard,
		practiceAnyway: training.practiceAnyway,
		canMove: board.canMove,
		isFork: board.isFork,
		branchesVisible: board.branchesVisible,
		toggleBranches: board.toggleBranches,
		traceMoves: board.traceMoves,
		currentLineLabel: board.currentLineLabel,
		branchLabel: board.branchLabel,
		currentComment: board.currentComment,
		traceElement: board.traceElement,
		continuationBoard: {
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
	};
}
