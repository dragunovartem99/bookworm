import type { ComputedRef } from "vue";

import { positionPrompt } from "../lib/position-prompt";
import type { TrainingSessionSnapshot } from "../lib/training-session-store";
import type { RepertoireMove, TrainingCard, TrainingPosition } from "../lib/types";
import type { TrainingSession } from "./useTrainingSession";

export function useCardSelection({
	session,
	cards,
	nextCard,
	hasUnseenMoves,
	isMoveNew,
	eligibleMoves,
	recentMove,
	presentPosition,
}: {
	session: TrainingSession;
	cards: ComputedRef<TrainingCard[]>;
	nextCard: (force: boolean) => TrainingCard | undefined;
	hasUnseenMoves: (position: TrainingPosition) => boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
	recentMove: (position: TrainingPosition) => RepertoireMove | undefined;
	presentPosition: (presentation: {
		position: TrainingPosition;
		isNew: boolean;
		message: string;
	}) => Promise<void>;
}) {
	function showPosition(position: TrainingPosition) {
		session.currentPosition.value = position;
		session.displayFen.value = position.fen;
		session.lastMove.value = position.path.at(-1) ?? null;
	}

	function restorePosition({
		position,
		snapshot,
	}: {
		position: TrainingPosition;
		snapshot: TrainingSessionSnapshot;
	}) {
		showPosition(position);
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
		const repeated = session.visitedFens.has(position.fen);
		const newCount = position.moves.filter((move) => isMoveNew(move)).length;
		const message = positionPrompt({
			position,
			newCount,
			repeated,
			lastPlayed: recentMove(position),
			target: eligibleMoves(position)[0],
		});

		session.visitedFens.add(position.fen);
		showPosition(position);
		session.hadMistake.value = false;
		session.status.value = isNew ? "learn" : "ready";
		session.statusMessage.value = message;
		void presentPosition({ position, isNew, message });
	}

	function chooseNextCard(force = false) {
		const next = nextCard(force);

		if (next) {
			setPosition(next);
			return;
		}

		session.currentPosition.value = null;
		session.displayFen.value = null;
		session.lastMove.value = null;
		session.status.value = cards.value.length === 0 ? "empty" : "caughtUp";
		session.statusMessage.value =
			cards.value.length === 0
				? "No moves to practice for this color. Try switching sides or choosing another chapter"
				: "No reviews due right now";
	}

	return { chooseNextCard, restorePosition };
}
