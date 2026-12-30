import { describe, expect, it } from "vitest";

import { resolveTrainingMove, trainingPrompt } from "./training-move";
import type { RepertoireMove, TrainingPosition } from "./types";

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
const options = {
	position,
	from: "e2",
	to: "e4",
	hadMistake: false,
	isMoveNew: () => false,
	eligibleMoves: () => [move],
};

describe("resolveTrainingMove", () => {
	it("rejects a wrong move and identifies the target", () => {
		expect(resolveTrainingMove({ ...options, from: "d2", to: "d4" })).toEqual({
			kind: "mistake",
			target: move,
		});
	});

	it("attributes a mistake to the selected card's target move rather than the first reply", () => {
		const other: RepertoireMove = { ...move, id: "d4", san: "d4", from: "d2", to: "d4" };
		const fork: TrainingPosition = { ...position, moves: [move, other] };

		expect(
			resolveTrainingMove({
				...options,
				position: fork,
				targetMove: other,
				from: "c2",
				to: "c4",
			})
		).toEqual({ kind: "mistake", target: other });
	});

	it("distinguishes guided learning from recall", () => {
		expect(resolveTrainingMove(options)).toMatchObject({
			kind: "continue",
			review: "recalled",
		});
		expect(resolveTrainingMove({ ...options, isMoveNew: () => true })).toMatchObject({
			kind: "continue",
			review: "guided",
		});
	});

	it("treats a corrected attempt as guided and continues the line", () => {
		expect(resolveTrainingMove({ ...options, hadMistake: true })).toEqual({
			kind: "continue",
			move,
			review: "guided",
		});
	});

	it("matches the exact promotion piece chosen in the picker", () => {
		const queen = { ...move, promotion: "q", san: "e8=Q" };
		const knight = { ...move, promotion: "n", san: "e8=N" };
		const promoOptions = {
			...options,
			eligibleMoves: () => [queen, knight],
		};

		expect(resolveTrainingMove({ ...promoOptions, promotion: "n" })).toMatchObject({
			kind: "continue",
			move: knight,
		});
		expect(resolveTrainingMove({ ...promoOptions, promotion: "r" })).toEqual({
			kind: "mistake",
			target: queen,
		});
	});
});

describe("trainingPrompt", () => {
	it("names a new target move on the selected card without naming sibling variations", () => {
		const other = { ...move, id: "d4", san: "d4" };
		expect(
			trainingPrompt({
				position: { ...position, moves: [move, other] },
				targetMove: other,
				isNew: true,
			})
		).toEqual({ key: "training.prompt.playMove", params: { move: "d4" } });
	});

	it("asks for recall without naming the move on a known card", () => {
		expect(trainingPrompt({ position, targetMove: move, isNew: false })).toEqual({
			key: "training.prompt.playFromMemory",
		});
	});
});
