import { describe, expect, it } from "vitest";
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
	it("records a mistake immediately and continues the line after correction as guided", () => {
		const { playMove, session, reviews } = fixture();

		playMove({ from: "d2", to: "d4" });

		expect(reviews).toEqual([expect.objectContaining({ result: "failed" })]);
		expect(session.sessionReviews.value).toBe(1);
		expect(session.status.value).toBe("wrong");

		playMove({ from: "e2", to: "e4" });

		expect(reviews).toEqual([
			{ move: expect.objectContaining({ id: "e4" }), result: "failed" },
			{ move: expect.objectContaining({ id: "e4" }), result: "guided" },
		]);
		expect(session.sessionReviews.value).toBe(2);
		expect(session.status.value).toBe("correct");
	});

	it("keeps mistake attribution and reveal on the selected card's target move", () => {
		const { session, reviews } = fixture();
		const target: RepertoireMove = {
			id: "d4",
			san: "d4",
			from: "d2",
			to: "d4",
			fen: "after-d4",
			children: [],
		};
		const first = session.currentPosition.value!.moves[0]!;
		session.currentPosition.value!.moves = [first, target];
		session.targetMoveId.value = target.id;
		const moves = useTrainingMoves({
			session,
			targetMove: computed(() => target),
			reviewMove: (review) => reviews.push(review),
			isMoveNew: () => false,
			eligibleMoves: (candidate) => candidate.moves,
			runOpponent: () => Promise.resolve(),
			getToken: () => 0,
		});

		moves.playMove({ from: "c2", to: "c4" });
		expect(reviews[0]).toEqual({ move: target, result: "failed" });

		moves.revealMove();
		expect(reviews).toHaveLength(1);
		expect(session.statusMessage.value).toEqual({
			key: "training.prompt.playMove",
			params: { move: "d4" },
		});
	});

	it("records revealing a move as one mistake", () => {
		const { revealMove, reviews } = fixture();

		revealMove();
		revealMove();

		expect(reviews).toHaveLength(1);
		expect(reviews[0]?.result).toBe("failed");
	});
});
