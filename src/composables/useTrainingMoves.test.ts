import { describe, expect, it } from "vitest";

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
	const position: TrainingPosition = {
		id: "start",
		fen: "start",
		moves: [move],
		path: [],
		branchLevel: 0,
	};
	const session = createTrainingSessionState();
	session.currentPosition.value = position;
	session.status.value = "ready";
	const reviews: Review[] = [];
	const moves = useTrainingMoves({
		session,
		reviewMove: (review) => reviews.push(review),
		isMoveNew: () => false,
		eligibleMoves: () => [move],
		runOpponent: () => Promise.resolve(),
		getToken: () => 0,
	});

	return { ...moves, session, reviews };
}

describe("useTrainingMoves", () => {
	it("records a mistake immediately and stops the line after correction", () => {
		const { playMove, session, reviews } = fixture();

		playMove({ from: "d2", to: "d4" });

		expect(reviews).toEqual([expect.objectContaining({ result: "failed" })]);
		expect(session.sessionReviews.value).toBe(1);
		expect(session.status.value).toBe("wrong");

		playMove({ from: "e2", to: "e4" });

		expect(reviews).toHaveLength(1);
		expect(session.sessionReviews.value).toBe(1);
		expect(session.status.value).toBe("complete");
	});

	it("records revealing a move as one mistake", () => {
		const { revealMove, reviews } = fixture();

		revealMove();
		revealMove();

		expect(reviews).toHaveLength(1);
		expect(reviews[0]?.result).toBe("failed");
	});
});
