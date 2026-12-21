import { describe, expect, it } from "vitest";

import { positionPrompt, replyProgress } from "./position-prompt";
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
const replies = position([move("Qxf7+"), move("Qh7+"), move("Qg4")]);

describe("positionPrompt", () => {
	it("accepts any of three replies", () => {
		expect(positionPrompt({ position: replies, newCount: 0, repeated: false })).toBe(
			"Play a reply from memory"
		);
	});

	it("explains a return with new replies left", () => {
		expect(positionPrompt({ position: replies, newCount: 2, repeated: true })).toBe(
			"Same position. Try a new reply"
		);
		expect(replyProgress({ position: replies, newCount: 2 })).toBe(
			"2 of 3 replies left to learn"
		);
	});

	it("shows a single new move", () => {
		expect(
			positionPrompt({ position: position([move("e4")]), newCount: 1, repeated: false })
		).toBe("Play e4");
	});
});
