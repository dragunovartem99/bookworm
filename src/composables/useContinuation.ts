import { computed, watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import type { BoardMoveInput } from "../lib/maia/position";
import type { BoardColor, HintArrow, RepertoireMove, TrainingPosition } from "../lib/types";
import { useFreePlay } from "./useFreePlay";

const NO_ARROWS: HintArrow[] = [];

type TrainingBoard = {
	boardFen: ComputedRef<string>;
	boardDests: ComputedRef<Map<string, string[]>>;
	canMove: ComputedRef<boolean>;
	canPremove: ComputedRef<boolean>;
	premove: Ref<BoardMoveInput | null>;
	setPremove: (move: BoardMoveInput) => void;
	clearPremove: () => void;
	lastMove: ComputedRef<RepertoireMove | null>;
	hintArrows: ComputedRef<HintArrow[]>;
};

export function useContinuation({
	studyId,
	chapterId,
	selectedColor,
	position,
	trainingBoard,
	resetKey,
	onTrainingMove,
}: {
	studyId: Ref<string>;
	chapterId: Ref<string>;
	selectedColor: Ref<BoardColor>;
	position: Ref<TrainingPosition | null>;
	trainingBoard: TrainingBoard;
	resetKey: Ref<number>;
	onTrainingMove: (move: BoardMoveInput) => void;
}) {
	const freePlay = useFreePlay({ selectedColor });

	watch([selectedColor, chapterId, studyId], () => freePlay.stop());

	const board = computed(() =>
		freePlay.active.value
			? {
					fen: freePlay.fen.value,
					dests: freePlay.dests.value,
					interactive: freePlay.canMove.value,
					premoveEnabled: freePlay.canPremove.value,
					premove: freePlay.premove.value,
					lastMove: freePlay.lastMove.value,
					hintArrows: NO_ARROWS,
					resetKey: resetKey.value + freePlay.resetKey.value,
				}
			: {
					fen: trainingBoard.boardFen.value,
					dests: trainingBoard.boardDests.value,
					interactive: trainingBoard.canMove.value,
					premoveEnabled: trainingBoard.canPremove.value,
					premove: trainingBoard.premove.value,
					lastMove: trainingBoard.lastMove.value,
					hintArrows: trainingBoard.hintArrows.value,
					resetKey: resetKey.value,
				}
	);

	function onBoardMove(move: BoardMoveInput) {
		if (freePlay.active.value) freePlay.playMove(move);
		else onTrainingMove(move);
	}

	function startFreePlay() {
		const startFen = position.value?.fen;
		if (!startFen) return;
		if (freePlay.startFen.value === startFen) freePlay.resume();
		else freePlay.start(startFen);
	}

	function onBoardPremove(move: BoardMoveInput) {
		if (freePlay.active.value) freePlay.setPremove(move);
		else trainingBoard.setPremove(move);
	}

	function onBoardPremoveCancel() {
		if (freePlay.active.value) freePlay.clearPremove();
		else trainingBoard.clearPremove();
	}

	return {
		freePlay,
		freePlayActive: freePlay.active,
		board,
		onBoardMove,
		onBoardPremove,
		onBoardPremoveCancel,
		startFreePlay,
	};
}
