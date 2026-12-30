import { describe, expect, it } from "vitest";

import { movePrompt } from "./move-prompt";
import type { RepertoireMove, TrainingPosition } from "./types";

const move = (san: string): RepertoireMove => ({
	id: san,
	san,
	from: "a1",
	to: "a2",
	fen: "",
	children: [],
});
const position = (moves: RepertoireMove[]): TrainingPosition => ({
	id: "0",
	fen: "",
	moves,
	path: [],
	branchLevel: 0,
});

describe("movePrompt for continuation positions (no targetMove)", () => {
	it("does not reveal a move during linear review", () => {
		expect(movePrompt({ position: position([move("d4")]), newMoves: [] })).toEqual({
			key: "training.prompt.playFromMemory",
		});
	});

	it("names a single new move in a linear position", () => {
		expect(movePrompt({ position: position([move("d4")]), newMoves: [move("d4")] })).toEqual({
			key: "training.prompt.playMove",
			params: { move: "d4" },
		});
	});

	it("uses the same prompt for any fork with new replies", () => {
		const replies = position([move("Qxg7"), move("Qh5")]);
		expect(movePrompt({ position: replies, newMoves: replies.moves })).toEqual({
			key: "training.prompt.chooseNewReply",
		});
		expect(movePrompt({ position: replies, newMoves: replies.moves.slice(0, 1) })).toEqual({
			key: "training.prompt.chooseNewReply",
		});
	});

	it("does not name replies during fork review", () => {
		const replies = position([move("Qxg7"), move("Qh5")]);
		expect(movePrompt({ position: replies, newMoves: [] })).toEqual({
			key: "training.prompt.replyFromMemory",
		});
	});

	it("marks an empty position as complete", () => {
		expect(movePrompt({ position: position([]), newMoves: [] })).toEqual({
			key: "training.prompt.lineComplete",
		});
	});
});

describe("movePrompt for a selected card (targetMove set)", () => {
	it("names a new target move on a fork without pushing sibling variations", () => {
		const target = move("d4");
		const pos = position([move("e4"), target]);
		expect(movePrompt({ position: pos, targetMove: target, newMoves: [target] })).toEqual({
			key: "training.prompt.playMove",
			params: { move: "d4" },
		});
	});

	it("asks for recall without naming the move during review", () => {
		const pos = position([move("e4"), move("d4")]);
		expect(
			movePrompt({ position: pos, targetMove: pos.moves[0], newMoves: [pos.moves[1]!] })
		).toEqual({ key: "training.prompt.replyFromMemory" });
		expect(
			movePrompt({ position: position([move("e4")]), targetMove: pos.moves[0], newMoves: [] })
		).toEqual({ key: "training.prompt.playFromMemory" });
	});
});
