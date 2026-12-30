import type { ComputedRef } from "vue";

import { movePrompt } from "../lib/move-prompt";
import { walkPath } from "../lib/opponent";
import { positionAtPath } from "../lib/repertoire";
import type { Chapter, RepertoireMove, TrainingCard } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type SelectionOptions = {
	session: TrainingSessionState;
	cards: ComputedRef<TrainingCard[]>;
	currentChapter: ComputedRef<Chapter | undefined>;
	nextCard: (force: boolean) => TrainingCard | undefined;
	isMoveNew: (move: RepertoireMove) => boolean;
	getToken: () => number;
	invalidate: () => void;
};

export function useCardSelection({
	session,
	cards,
	currentChapter,
	nextCard,
	isMoveNew,
	getToken,
	invalidate,
}: SelectionOptions) {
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

	// Show how the target position is reached along its exact line instead of teleporting.
	async function walkToCard(card: TrainingCard, start: TrainingCard["position"]) {
		const token = getToken();
		session.targetMoveId.value = undefined;
		session.hadMistake.value = false;
		session.currentPosition.value = start;
		session.status.value = "opponent";
		session.statusMessage.value = { key: "training.prompt.walkingPath" };

		const finished = await walkPath({
			position: start,
			moves: card.position.path,
			active: () => token === getToken(),
			onPosition: (next) => {
				session.currentPosition.value = next;
			},
		});
		// Invalidate so premoves queued during the walk are dropped before setCard.
		if (finished && token === getToken()) {
			invalidate();
			setCard(card);
		}
	}

	function openCard(card: TrainingCard) {
		const start = currentChapter.value
			? positionAtPath({ chapter: currentChapter.value, path: [] })
			: undefined;
		if (start && card.position.path.length > 0) void walkToCard(card, start);
		else setCard(card);
	}

	function chooseNextCard(force = false) {
		const next = nextCard(force);

		if (next) {
			openCard(next);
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
