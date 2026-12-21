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
});
