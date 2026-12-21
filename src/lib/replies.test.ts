import { describe, expect, it } from "vitest";

import { eligibleReplies, recentReply } from "./replies";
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

		expect(replies.map((item) => item.san)).toEqual(["Qxf7+"]);
	});

	it("keeps a learning reply eligible while other replies are new", () => {
		const replies = eligibleReplies({
			position,
			isMoveNew: (item) => item.san === "Qh7+",
			progressForMove: learningReplyProgress,
		});

		expect(replies.map((item) => item.san)).toEqual(["Qxf7+", "Qh7+"]);
	});

	it("selects the least recently reviewed reply", () => {
		const replies = eligibleReplies({ position, isMoveNew: () => false, progressForMove });

		expect(replies.map((item) => item.san)).toEqual(["Qh7+"]);
		expect(recentReply({ position, progressForMove })?.san).toBe("Qh7+");
	});

	it("uses an alternative when mainline is not due", () => {
		const replies = eligibleReplies({
			position,
			isMoveNew: () => false,
			progressForMove: (item) =>
				item.san === "Qxf7+"
					? progress("2999-01-01", "2026-01-01")
					: progress("2026-01-01", "2026-01-02"),
		});

		expect(replies.map((item) => item.san)).toEqual(["Qh7+"]);
	});
});
