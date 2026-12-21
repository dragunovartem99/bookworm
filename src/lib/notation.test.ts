import { describe, expect, it } from "vitest";

import { splitMoves, toFigurines } from "./notation";

describe("toFigurines", () => {
	it("uses chess glyphs without changing the rest of the SAN", () => {
		expect(toFigurines("Bxg5")).toBe("♗xg5");
		expect(toFigurines("Nf3")).toBe("♘f3");
		expect(toFigurines("e4")).toBe("e4");
	});
});

describe("splitMoves", () => {
	it("separates the move from the task text", () => {
		expect(splitMoves("Play Bxg5")).toEqual([
			{ text: "Play ", move: false },
			{ text: "Bxg5", move: true },
		]);
		expect(splitMoves("Try Nf3 instead")).toEqual([
			{ text: "Try ", move: false },
			{ text: "Nf3", move: true },
			{ text: " instead", move: false },
		]);
	});

	it("leaves a task without a SAN move intact", () => {
		expect(splitMoves("Play your move from memory")).toEqual([
			{ text: "Play your move from memory", move: false },
		]);
	});
});
