import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";

import type {
	BoardColor,
	Chapter,
	RepertoireMove,
	ReviewResult,
	Study,
	TrainingCard,
} from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useCardSelection } from "./useCardSelection";
import { useTrainingMoves } from "./useTrainingMoves";
import { useTrainingPersistence } from "./useTrainingPersistence";

type TrainingOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	cards: ComputedRef<TrainingCard[]>;
	reviewMove: (review: { move: RepertoireMove; result: ReviewResult }) => void;
	isMoveNew: (move: RepertoireMove) => boolean;
	nextCard: (options: { force: boolean }) => TrainingCard | undefined;
};

export function useTraining({
	study,
	currentChapter,
	selectedColor,
	cards,
	reviewMove,
	isMoveNew,
	nextCard,
}: TrainingOptions) {
	const session = createTrainingSessionState();
	const targetMove = computed(() =>
		session.currentPosition.value?.moves.find((move) => move.id === session.targetMoveId.value)
	);
	const choose = (force: boolean) => nextCard({ force });
	const { chooseNextCard } = useCardSelection({
		session,
		cards,
		nextCard: choose,
		isMoveNew,
	});
	const { playMove, revealMove } = useTrainingMoves({
		session,
		targetMove,
		reviewMove,
		isMoveNew,
		chooseNextCard: () => chooseNextCard(false),
	});
	const { restartTraining } = useTrainingPersistence({
		study,
		currentChapter,
		selectedColor,
		session,
		chooseNextCard,
	});

	return {
		...session,
		targetMove,
		restartTraining,
		playMove,
		revealMove,
		nextCard: () => chooseNextCard(false),
		practiceAnyway: () => chooseNextCard(true),
	};
}
