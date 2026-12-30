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
const other: RepertoireMove = { ...move, id: "d4", san: "d4", from: "d2", to: "d4" };

function position(moves: RepertoireMove[]): TrainingPosition {
	return { id: "start", fen: "start", moves, path: [], branchLevel: 0 };
}

const options = {
	targetMove: move,
	from: "e2",
	to: "e4",
	hadMistake: false,
	isMoveNew: () => false,
};

describe("resolveTrainingMove", () => {
	it("rejects a wrong move and identifies the target", () => {
		expect(resolveTrainingMove({ ...options, from: "d2", to: "d4" })).toEqual({
			kind: "mistake",
			target: move,
		});
	});

	it("requires the selected target move even when a sibling repertoire reply is played", () => {
		expect(resolveTrainingMove({ ...options, from: other.from, to: other.to })).toEqual({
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

	it("treats a corrected attempt as guided", () => {
		expect(resolveTrainingMove({ ...options, hadMistake: true })).toEqual({
			kind: "continue",
			move,
			review: "guided",
		});
	});

	it("matches the exact promotion piece chosen in the picker", () => {
		const queen = { ...move, promotion: "q", san: "e8=Q" };
		const target = queen;
		const promoOptions = { ...options, targetMove: target };

		expect(
			resolveTrainingMove({
				...promoOptions,
				from: queen.from,
				to: queen.to,
				promotion: "q",
			})
		).toEqual({ kind: "continue", move: queen, review: "recalled" });
		expect(
			resolveTrainingMove({
				...promoOptions,
				from: queen.from,
				to: queen.to,
				promotion: "r",
			})
		).toEqual({ kind: "mistake", target: queen });
	});
});

describe("trainingPrompt", () => {
	it("names and hints a new target move without pushing sibling variations", () => {
		expect(
			trainingPrompt({ position: position([move, other]), targetMove: other, isNew: true })
		).toEqual({ key: "training.prompt.playMove", params: { move: "d4" } });
	});

	it("asks for recall without naming the move during review", () => {
		expect(
			trainingPrompt({ position: position([move, other]), targetMove: move, isNew: false })
		).toEqual({ key: "training.prompt.replyFromMemory" });
		expect(
			trainingPrompt({ position: position([move]), targetMove: move, isNew: false })
		).toEqual({ key: "training.prompt.playFromMemory" });
	});
});
