import { computed, ref } from "vue";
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
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useCardSelection } from "./useCardSelection";
import { useOpponent } from "./useOpponent";
import { useTrainingMoves } from "./useTrainingMoves";
import { useTrainingPersistence } from "./useTrainingPersistence";
import { useTrainingPremove } from "./useTrainingPremove";

type TrainingOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	cards: ComputedRef<TrainingCard[]>;
	reviewMove: (review: { move: RepertoireMove; result: ReviewResult }) => void;
	isMoveNew: (move: RepertoireMove) => boolean;
	hasUnseenMoves: (position: TrainingPosition) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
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
	nextCard,
}: TrainingOptions) {
	const session = createTrainingSessionState();
	const targetMove = computed(() =>
		session.currentPosition.value?.moves.find((move) => move.id === session.targetMoveId.value)
	);
	const advanceToken = ref(0);
	const getToken = () => advanceToken.value;
	const invalidate = () => (advanceToken.value += 1);
	const choose = (force: boolean) => nextCard({ force });
	const context = { study, currentChapter, selectedColor };
	const { chooseNextCard, restorePosition } = useCardSelection({
		session,
		cards,
		nextCard: choose,
		hasUnseenMoves,
		isMoveNew,
	});
	const { runOpponent } = useOpponent({
		session,
		selectedColor,
		getToken,
		hasUnseenMoves,
		isMoveNew,
	});
	const { playMove, revealMove } = useTrainingMoves({
		session,
		targetMove,
		reviewMove,
		isMoveNew,
		eligibleMoves,
		runOpponent,
		getToken,
	});
	const { restartTraining } = useTrainingPersistence({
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
		targetMove,
		restartTraining,
		playMove,
		revealMove,
		...useTrainingPremove({ session, isMoveNew, eligibleMoves, playMove, getToken }),
		nextCard: () => {
			invalidate();
			chooseNextCard(false);
		},
		practiceAnyway: () => {
			invalidate();
			chooseNextCard(true);
		},
	};
}
