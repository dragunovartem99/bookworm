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
import { useCardNavigation } from "./useCardNavigation";
import { useCardSelection } from "./useCardSelection";
import { useOpponent } from "./useOpponent";
import { useTrainingMoves } from "./useTrainingMoves";
import { useTrainingPersistence } from "./useTrainingPersistence";
import { useTrainingPremove } from "./useTrainingPremove";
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
	const session = useTrainingSession();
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
	const navigation = useCardNavigation({
		invalidate,
		chooseNextCard,
		session,
		hasCards: () => cards.value.length > 0,
		resetOn: () => `${study.value?.id}:${currentChapter.value?.id}:${selectedColor.value}`,
	});

	return {
		...session,
		restartTraining: () => {
			navigation.resetNavigation();
			restartTraining();
		},
		playMove,
		revealMove,
		...useTrainingPremove({ session, isMoveNew, eligibleMoves, playMove, getToken }),
		nextCard: navigation.nextCard,
		practiceAnyway: navigation.practiceAnyway,
	};
}
