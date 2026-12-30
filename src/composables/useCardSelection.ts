import type { ComputedRef } from "vue";

import { movePrompt } from "../lib/move-prompt";
import type { RepertoireMove, TrainingCard } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

export function useCardSelection({
	session,
	cards,
	nextCard,
	isMoveNew,
}: {
	session: TrainingSessionState;
	cards: ComputedRef<TrainingCard[]>;
	nextCard: (force: boolean) => TrainingCard | undefined;
	isMoveNew: (move: RepertoireMove) => boolean;
}) {
	function setCard(card: TrainingCard) {
		const { position, move } = card;
		const isNew = isMoveNew(move);

		session.targetMoveId.value = move.id;
		session.currentPosition.value = position;
		session.hadMistake.value = false;
		session.status.value = isNew ? "learn" : "ready";
		session.statusMessage.value = movePrompt({
			position,
			targetMove: move,
			newMoves: position.moves.filter(isMoveNew),
		});
	}

	function chooseNextCard(force = false) {
		const next = nextCard(force);

		if (next) {
			setCard(next);
			return;
		}

		// Keep the last position on caughtUp so the board and Maia stay anchored to it.
		session.targetMoveId.value = undefined;
		if (cards.value.length === 0) session.currentPosition.value = null;
		session.status.value = cards.value.length === 0 ? "empty" : "caughtUp";
		session.statusMessage.value =
			cards.value.length === 0
				? { key: "training.prompt.noMovesForColor" }
				: { key: "training.prompt.noReviewsDue" };
	}

	return { setCard, chooseNextCard };
}
