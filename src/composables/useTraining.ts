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
	nextCard,
}: TrainingOptions) {
	const session = createTrainingSessionState();
	const targetMove = computed(() =>
		session.currentPosition.value?.moves.find((move) => move.id === session.targetMoveId.value)
	);
	const advanceToken = ref(0);
	const getToken = () => advanceToken.value;
	const invalidate = () => (advanceToken.value += 1);
	const { chooseNextCard } = useCardSelection({
		session,
		cards,
		currentChapter,
		nextCard: (force) => nextCard({ force }),
		isMoveNew,
		getToken,
		invalidate,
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
		runOpponent,
		getToken,
	});
	const { restartTraining } = useTrainingPersistence({
		study,
		currentChapter,
		selectedColor,
		session,
		chooseNextCard,
		invalidate,
		runOpponent,
		getToken,
	});

	const pickNext = (force: boolean) => {
		invalidate();
		chooseNextCard(force);
	};

	return {
		...session,
		targetMove,
		restartTraining,
		playMove,
		revealMove,
		...useTrainingPremove({
			session,
			isMoveNew,
			eligibleMoves: (position) => position.moves,
			playMove,
			getToken,
		}),
		nextCard: () => pickNext(false),
		practiceAnyway: () => pickNext(true),
	};
}
