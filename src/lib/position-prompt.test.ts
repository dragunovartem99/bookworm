import { describe, expect, it } from "vitest";

import { positionPrompt } from "./position-prompt";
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

describe("positionPrompt", () => {
	it("does not reveal a move during linear review", () => {
		expect(positionPrompt({ position: position([move("d4")]), newMoves: [] })).toBe(
			"Play from memory"
		);
	});

	it("names a single new move in a linear position", () => {
		expect(positionPrompt({ position: position([move("d4")]), newMoves: [move("d4")] })).toBe(
			"Play d4"
		);
	});

	it("uses the same prompt for any fork with new replies", () => {
		const replies = position([move("Qxg7"), move("Qh5")]);

		expect(positionPrompt({ position: replies, newMoves: replies.moves })).toBe(
			"Choose a new reply"
		);
		expect(positionPrompt({ position: replies, newMoves: replies.moves.slice(0, 1) })).toBe(
			"Choose a new reply"
		);
	});

	it("does not name replies during fork review", () => {
		const replies = position([move("Qxg7"), move("Qh5")]);

		expect(positionPrompt({ position: replies, newMoves: [] })).toBe(
			"Play a reply from memory"
		);
	});
});
