import { describe, expect, it, vi } from "vitest";
import { computed } from "vue";

import type { RepertoireMove, ReviewResult, TrainingPosition } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTrainingMoves } from "./useTrainingMoves";

type Review = { move: RepertoireMove; result: ReviewResult };

function fixture() {
	const move: RepertoireMove = {
		id: "e4",
		san: "e4",
		from: "e2",
		to: "e4",
		fen: "after-e4",
		children: [],
	};
	const sibling: RepertoireMove = { ...move, id: "e5", san: "d4", from: "d2", to: "d4" };
	const position: TrainingPosition = {
		id: "start",
		fen: "start",
		moves: [move, sibling],
		path: [],
		branchLevel: 0,
	};
	const session = createTrainingSessionState();
	session.currentPosition.value = position;
	session.targetMoveId.value = move.id;
	session.status.value = "ready";
	const reviews: Review[] = [];
	const chooseNextCard = vi.fn<() => void>();
	const moves = useTrainingMoves({
		session,
		targetMove: computed(() =>
			position.moves.find((candidate) => candidate.id === session.targetMoveId.value)
		),
		reviewMove: (review) => reviews.push(review),
		isMoveNew: () => false,
		chooseNextCard,
	});

	return { ...moves, session, reviews, chooseNextCard, move, sibling };
}

describe("useTrainingMoves", () => {
	it("records a mistake once, then advances to the next card after a guided correction", () => {
		const { playMove, session, reviews, chooseNextCard, move } = fixture();

		playMove({ from: "c2", to: "c4" });
		playMove({ from: "g2", to: "g4" });

		expect(reviews).toEqual([{ move, result: "failed" }]);
		expect(session.sessionReviews.value).toBe(1);
		expect(session.status.value).toBe("wrong");
		expect(chooseNextCard).not.toHaveBeenCalled();

		playMove({ from: move.from, to: move.to });

		expect(reviews).toEqual([
			{ move, result: "failed" },
			{ move, result: "guided" },
		]);
		expect(chooseNextCard).toHaveBeenCalledTimes(1);
	});

	it("does not credit a different repertoire reply at the same fork to the target card", () => {
		const { playMove, reviews, chooseNextCard, move, sibling } = fixture();

		playMove({ from: sibling.from, to: sibling.to });

		expect(reviews).toEqual([{ move, result: "failed" }]);
		expect(chooseNextCard).not.toHaveBeenCalled();
	});

	it("records revealing a move once and prompts for the target move", () => {
		const { revealMove, reviews, session, move, chooseNextCard } = fixture();

		revealMove();
		revealMove();

		expect(reviews).toEqual([{ move, result: "failed" }]);
		expect(session.statusMessage.value).toEqual({
			key: "training.prompt.playMove",
			params: { move: "e4" },
		});
		expect(chooseNextCard).not.toHaveBeenCalled();
	});
});
