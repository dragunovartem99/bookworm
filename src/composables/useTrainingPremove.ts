import { computed, ref, watch } from "vue";

import type { BoardMoveInput } from "../lib/maia/position";
import { resolveTrainingMove } from "../lib/training-move";
import type { RepertoireMove, TrainingPosition } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

function isApplicablePremove({
	position,
	move,
	hadMistake,
	isMoveNew,
	eligibleMoves,
}: {
	position: TrainingPosition;
	move: BoardMoveInput;
	hadMistake: boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
}) {
	return (
		resolveTrainingMove({
			position,
			from: move.from,
			to: move.to,
			promotion: move.promotion,
			hadMistake,
			isMoveNew,
			eligibleMoves,
		}).kind !== "mistake"
	);
}

export function useTrainingPremove({
	session,
	isMoveNew,
	eligibleMoves,
	playMove,
	getToken,
}: {
	session: TrainingSessionState;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
	playMove: (move: BoardMoveInput) => void;
	getToken: () => number;
}) {
	const premove = ref<BoardMoveInput | null>(null);
	let token = 0;
	const canPremove = computed(() => session.status.value === "opponent");

	function setPremove(move: BoardMoveInput) {
		if (!canPremove.value) return;
		token = getToken();
		premove.value = move;
	}

	function clearPremove() {
		premove.value = null;
	}

	function consumePremove(status: string) {
		if (status === "opponent") return;

		const queued = premove.value;
		premove.value = null;
		if (!queued || token !== getToken()) return;
		if (status !== "learn" && status !== "ready") return;

		const position = session.currentPosition.value;
		const hadMistake = session.hadMistake.value;
		const applicable =
			position &&
			isApplicablePremove({ position, move: queued, hadMistake, isMoveNew, eligibleMoves });
		if (!applicable) return;

		playMove(queued);
	}

	watch(session.status, consumePremove);

	return { canPremove, premove, setPremove, clearPremove };
}
