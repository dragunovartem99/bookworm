import type { ComputedRef } from "vue";

import { positionPrompt } from "../lib/position-prompt";
import type { TrainingSessionSnapshot } from "../lib/training-session-store";
import type { RepertoireMove, TrainingCard, TrainingPosition } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

export function useCardSelection({
	session,
	cards,
	nextCard,
	hasUnseenMoves,
	isMoveNew,
}: {
	session: TrainingSessionState;
	cards: ComputedRef<TrainingCard[]>;
	nextCard: (force: boolean) => TrainingCard | undefined;
	hasUnseenMoves: (position: TrainingPosition) => boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
}) {
	function showPosition(position: TrainingPosition) {
		session.currentPosition.value = position;
	}

	function restorePosition({
		position,
		snapshot,
	}: {
		position: TrainingPosition;
		snapshot: TrainingSessionSnapshot;
	}) {
		showPosition(position);
		session.targetMoveId.value = undefined;
		session.visitedFens.clear();
		snapshot.visitedFens.forEach((fen) => session.visitedFens.add(fen));
		session.hadMistake.value = snapshot.hadMistake;
		session.status.value = snapshot.status;
		session.statusMessage.value = snapshot.statusMessage;
		session.sessionReviews.value = snapshot.sessionReviews;
	}

	function setPosition(card: TrainingCard) {
		const position = card.position;
		const isNew = hasUnseenMoves(position);
		session.targetMoveId.value = card.move.id;
		const newMoves = position.moves.filter((move) => isMoveNew(move));
		const message = positionPrompt({ position, newMoves });

		session.visitedFens.add(position.fen);
		showPosition(position);
		session.hadMistake.value = false;
		session.status.value = isNew ? "learn" : "ready";
		session.statusMessage.value = message;
	}

	function chooseNextCard(force = false) {
		const next = nextCard(force);

		if (next) {
			setPosition(next);
			return;
		}

		// Keep the finished position on caughtUp so the board, trace, Maia start and
		// session snapshot stay anchored to the line the user just completed.
		if (cards.value.length === 0) session.currentPosition.value = null;
		session.status.value = cards.value.length === 0 ? "empty" : "caughtUp";
		session.statusMessage.value =
			cards.value.length === 0
				? { key: "training.prompt.noMovesForColor" }
				: { key: "training.prompt.noReviewsDue" };
	}

	return { chooseNextCard, restorePosition };
}
