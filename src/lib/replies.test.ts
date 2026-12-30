import { describe, expect, it } from "vitest";

import { needsReplyReview } from "./replies";
import type { RepertoireMove } from "./types";

const move: RepertoireMove = {
	id: "Qxf7+",
	san: "Qxf7+",
	from: "a1",
	to: "a2",
	fen: "",
	children: [],
};

describe("needsReplyReview", () => {
	it("marks learning and due cards for review and leaves scheduled reviews alone", () => {
		expect(
			needsReplyReview({
				move,
				progressForMove: () => ({
					due: "2999-01-01",
					interval: 0,
					reviews: 1,
					lapses: 0,
				}),
			})
		).toBe(true);
		expect(
			needsReplyReview({
				move,
				progressForMove: () => ({ due: "2000-01-01", interval: 3, reviews: 2, lapses: 0 }),
			})
		).toBe(true);
		expect(
			needsReplyReview({
				move,
				progressForMove: () => ({ due: "2999-01-01", interval: 3, reviews: 2, lapses: 0 }),
			})
		).toBe(false);
	});
});
