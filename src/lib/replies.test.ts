import { describe, expect, it } from "vitest";

import { eligibleReplies, needsReplyReview } from "./replies";
import type { RepertoireMove, TrainingPosition } from "./types";

const makeMove = (san: string): RepertoireMove => ({
	id: san,
	san,
	from: "a1",
	to: "a2",
	fen: "",
	children: [],
});
const position: TrainingPosition = {
	id: "0",
	fen: "position",
	moves: [makeMove("Qxf7+"), makeMove("Qh7+")],
	path: [],
	branchLevel: 0,
};
const progress = (due: string, lastReviewed: string) => ({
	due,
	lastReviewed,
	interval: 1,
	reviews: 1,
	lapses: 0,
});
const progressForMove = (item: RepertoireMove) =>
	item.san === "Qxf7+"
		? progress("2026-01-03", "2026-01-01")
		: progress("2026-01-01", "2026-01-02");
const learningReplyProgress = (item: RepertoireMove) =>
	item.san === "Qxf7+" ? { due: "2026-01-01", interval: 0, reviews: 0, lapses: 1 } : undefined;

describe("eligibleReplies", () => {
	it("prioritizes new replies", () => {
		const replies = eligibleReplies({
			position,
			isMoveNew: (item) => item.san === "Qxf7+",
			progressForMove: () => undefined,
		});

		expect(replies.map((item) => item.san)).toEqual(["Qxf7+", "Qh7+"]);
	});

	it("accepts an already seen learning reply while prioritizing the new one", () => {
		const replies = eligibleReplies({
			position,
			isMoveNew: (item) => item.san === "Qh7+",
			progressForMove: learningReplyProgress,
		});

		expect(replies.map((item) => item.san)).toEqual(["Qh7+", "Qxf7+"]);
	});

	it("accepts every reply in memory mode and reveals the least recently reviewed first", () => {
		const replies = eligibleReplies({ position, isMoveNew: () => false, progressForMove });

		expect(replies.map((item) => item.san)).toEqual(["Qh7+", "Qxf7+"]);
	});

	it("marks every learning reply for review even before its timer", () => {
		const move = position.moves[0]!;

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
	});
});
