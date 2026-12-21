import { ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import type {
	BoardColor,
	Chapter,
	RepertoireMove,
	ReviewResult,
	Study,
	TrainingCard,
	TrainingPosition,
} from "../lib/types";
import { useCardSelection } from "./useCardSelection";
import { useOpponent } from "./useOpponent";
import { usePositionPresenter } from "./usePositionPresenter";
import { useTrainingMoves } from "./useTrainingMoves";
import { useTrainingPersistence } from "./useTrainingPersistence";
import { useTrainingSession } from "./useTrainingSession";

type TrainingOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	cards: ComputedRef<TrainingCard[]>;
	reviewMove: (review: { move: RepertoireMove; result: ReviewResult }) => void;
	isMoveNew: (move: RepertoireMove) => boolean;
	hasUnseenMoves: (position: TrainingPosition) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
	recentMove: (position: TrainingPosition) => RepertoireMove | undefined;
	nextCard: (options: { force: boolean }) => TrainingCard | undefined;
};

export function useTraining({
	study,
	currentChapter,
	selectedColor,
	cards,
	reviewMove,
	isMoveNew,
	hasUnseenMoves,
	eligibleMoves,
	recentMove,
	nextCard,
}: TrainingOptions) {
	const session = useTrainingSession();
	const advanceToken = ref(0);
	const getToken = () => advanceToken.value;
	const invalidate = () => (advanceToken.value += 1);
	const choose = (force: boolean) => nextCard({ force });
	const context = { study, currentChapter, selectedColor };
	const { presentPosition } = usePositionPresenter({ ...context, session, getToken });
	const { chooseNextCard, restorePosition } = useCardSelection({
		session,
		cards,
		nextCard: choose,
		hasUnseenMoves,
		isMoveNew,
		eligibleMoves,
		recentMove,
		presentPosition,
	});
	const { runOpponent } = useOpponent({
		session,
		selectedColor,
		getToken,
		hasUnseenMoves,
		isMoveNew,
		eligibleMoves,
		recentMove,
	});
	const { playMove, revealMove } = useTrainingMoves({
		session,
		reviewMove,
		isMoveNew,
		eligibleMoves,
		runOpponent,
		getToken,
	});

	useTrainingPersistence({
		...context,
		session,
		restorePosition,
		runOpponent,
		getToken,
		invalidate,
		chooseNextCard,
	});

	return {
		...session,
		playMove,
		revealMove,
		nextCard: () => {
			invalidate();
			chooseNextCard();
		},
		practiceAnyway: () => {
			invalidate();
			chooseNextCard(true);
		},
	};
}
