import { describe, expect, it } from "vitest";

import { resolveTrainingMove } from "./training-move";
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

	it("ends a corrected attempt without recording a successful review", () => {
		expect(resolveTrainingMove({ ...options, hadMistake: true })).toEqual({
			kind: "retry",
			move,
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
