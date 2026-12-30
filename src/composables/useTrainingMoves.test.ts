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
	const position: TrainingPosition = {
		id: "start",
		fen: "start",
		moves: [move],
		path: [],
		branchLevel: 0,
	};
	const session = createTrainingSessionState();
	session.currentPosition.value = position;
	session.targetMoveId.value = move.id;
	session.status.value = "ready";
	const reviews: Review[] = [];
	const runOpponent = vi.fn<() => Promise<void>>(() => Promise.resolve());
	const moves = useTrainingMoves({
		session,
		targetMove: computed(() =>
			session.currentPosition.value?.moves.find(
				(candidate) => candidate.id === session.targetMoveId.value
			)
		),
		reviewMove: (review) => reviews.push(review),
		isMoveNew: () => false,
		runOpponent,
		getToken: () => 0,
	});

	return { ...moves, session, reviews, runOpponent, move };
}

describe("useTrainingMoves", () => {
	it("records a mistake immediately and continues the line after correction as guided", () => {
		const { playMove, session, reviews, runOpponent, move } = fixture();

		playMove({ from: "d2", to: "d4" });

		expect(reviews).toEqual([{ move, result: "failed" }]);
		expect(session.status.value).toBe("wrong");
		expect(runOpponent).not.toHaveBeenCalled();

		playMove({ from: move.from, to: move.to });

		expect(reviews).toEqual([
			{ move, result: "failed" },
			{ move, result: "guided" },
		]);
		expect(session.currentPosition.value?.fen).toBe("after-e4");
		expect(session.targetMoveId.value).toBeUndefined();
		expect(runOpponent).toHaveBeenCalledTimes(1);
	});

	it("keeps mistake attribution and reveal on the selected card's target move", () => {
		const { session, reviews } = fixture();
		const target: RepertoireMove = {
			...session.currentPosition.value!.moves[0]!,
			id: "d4",
			san: "d4",
		};
		session.currentPosition.value!.moves = [...session.currentPosition.value!.moves, target];
		session.targetMoveId.value = target.id;

		const moves = useTrainingMoves({
			session,
			targetMove: computed(() => target),
			reviewMove: (review) => reviews.push(review),
			isMoveNew: () => false,
			runOpponent: () => Promise.resolve(),
			getToken: () => 0,
		});

		moves.playMove({ from: "c2", to: "c4" });
		expect(reviews[0]).toEqual({ move: target, result: "failed" });

		moves.revealMove();
		expect(reviews).toHaveLength(1);
	});

	it("records revealing a move as one mistake", () => {
		const { revealMove, reviews } = fixture();

		revealMove();
		revealMove();

		expect(reviews).toHaveLength(1);
		expect(reviews[0]?.result).toBe("failed");
	});
});
