import { HINT_BRUSHES } from "@dragunovartem99/vue-chessground";
import { describe, expect, it } from "vitest";

import { hintShapes, toBoardEvent, toSquareMove } from "./board-config";
import type { RepertoireMove } from "./types";

const move = {
	id: "e4",
	san: "e4",
	from: "e2",
	to: "e4",
	fen: "fen",
	children: [],
} as RepertoireMove;

describe("board bridge helpers", () => {
	it("maps hint arrows to shapes with a palette that defines their brushes", () => {
		const shapes = hintShapes([
			{ move, status: "new" },
			{ move, status: "review" },
		]);

		expect(shapes).toEqual([
			{ orig: "e2", dest: "e4", brush: "new" },
			{ orig: "e2", dest: "e4", brush: "review" },
		]);
		for (const brush of ["new", "review", "learned"]) expect(HINT_BRUSHES[brush]).toBeDefined();
	});

	it("converts package moves and premoves into bookworm inputs", () => {
		expect(toBoardEvent({ from: "e7", to: "e8", promotion: "queen" })).toEqual({
			from: "e7",
			to: "e8",
			promotion: "q",
		});
		expect(toBoardEvent({ from: "g1", to: "f3" })).toEqual({ from: "g1", to: "f3" });
		expect(toSquareMove({ from: "a2", to: "a3" })).toEqual({ from: "a2", to: "a3" });
		expect(toSquareMove(null)).toBeNull();
	});
});
