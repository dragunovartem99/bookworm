import type { ComputedRef } from "vue";

import { movePrompt } from "../lib/move-prompt";
import { previewPath, STANDARD_ANIMATION_MS } from "../lib/opponent";
import { positionAtPath } from "../lib/repertoire";
import type { Chapter, RepertoireMove, TrainingCard, TrainingPosition } from "../lib/types";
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

export function useCardSelection(options: SelectionOptions) {
	const { session, cards, currentChapter, nextCard, isMoveNew, getToken, invalidate } = options;
	let walkId = 0;

	function setCard(card: TrainingCard) {
		const { position, move } = card;
		const isNew = isMoveNew(move);

		session.animationDuration.value = STANDARD_ANIMATION_MS;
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

	async function walkToPosition(position: TrainingPosition, onArrive: () => void): Promise<void> {
		const id = ++walkId;
		const token = getToken();
		const active = () => id === walkId && token === getToken();
		const start = currentChapter.value
			? positionAtPath({ chapter: currentChapter.value, path: [] })
			: undefined;

		if (!start || position.path.length === 0) {
			onArrive();
			return;
		}

		session.targetMoveId.value = undefined;
		session.hadMistake.value = false;
		session.status.value = "opponent";
		session.statusMessage.value = { key: "training.prompt.walkingPath" };

		const finished = await previewPath({
			position: start,
			moves: position.path,
			active,
			onPosition: (next) => {
				session.currentPosition.value = next;
			},
			onAnimation: (durationMs) => {
				session.animationDuration.value = durationMs;
			},
		});
		if (id !== walkId) return;
		session.animationDuration.value = STANDARD_ANIMATION_MS;
		if (finished && active()) onArrive();
	}

	function walkToCard(card: TrainingCard) {
		void walkToPosition(card.position, () => {
			invalidate();
			setCard(card);
		});
	}

	function chooseNextCard(force = false) {
		invalidate();
		const next = nextCard(force);

		if (next) return walkToCard(next);

		// Keep the last position on caughtUp so the board and Maia stay anchored to it.
		walkId += 1;
		session.animationDuration.value = STANDARD_ANIMATION_MS;
		session.targetMoveId.value = undefined;
		if (cards.value.length === 0) session.currentPosition.value = null;
		session.status.value = cards.value.length === 0 ? "empty" : "caughtUp";
		session.statusMessage.value =
			cards.value.length === 0
				? { key: "training.prompt.noMovesForColor" }
				: { key: "training.prompt.noReviewsDue" };
	}

	return { setCard, chooseNextCard, walkToPosition };
}
