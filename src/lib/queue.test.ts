import { describe, expect, it } from "vitest";

import { getQueueStats, pickNextCard } from "./queue";
import { reviewCard } from "./scheduler";
import type { CardProgress, TrainingCard, TrainingPosition } from "./types";

function card({ id, line }: { id: string; line: string[] }): TrainingCard {
	const path = line.map((san, index) => ({
		id: `${id}-${index}`,
		san,
		from: "a1",
		to: "a2",
		fen: "",
		children: [],
	}));
	const position: TrainingPosition = {
		id,
		branchLevel: 0,
		fen: "",
		moves: [],
		path,
	};

	return { position, move: path.at(-1) ?? path[0]! };
}

const now = new Date("2026-01-01T00:00:00.000Z");
const options = { progressFor: () => undefined, force: false, now };

function progress(due: string): CardProgress {
	return { due, interval: 1, reviews: 1, lapses: 0, lastReviewed: due };
}

function progressFor(candidate: TrainingCard): CardProgress {
	return progress(candidate.position.id === "earlier" ? "2025-12-31" : "2026-01-01");
}

describe("pickNextCard", () => {
	it("starts with the shortest new line instead of walking backwards from its end", () => {
		const end = card({ id: "end", line: ["e4", "e5", "Nf3", "Nc6"] });
		const middle = card({ id: "middle", line: ["e4", "e5", "Nf3"] });
		const start = card({ id: "start", line: ["e4"] });

		expect(pickNextCard({ ...options, cards: [end, middle, start] })?.position.id).toBe(
			"start"
		);
	});

	it("selects the oldest due review", () => {
		const later = card({ id: "later", line: ["d4"] });
		const earlier = card({ id: "earlier", line: ["e4"] });
		expect(
			pickNextCard({ ...options, progressFor, cards: [later, earlier] })?.position.id
		).toBe("earlier");
	});
});

describe("getQueueStats", () => {
	it("separates new, learning and due review cards", () => {
		const cards = [
			card({ id: "fresh", line: ["e4"] }),
			card({ id: "learning", line: ["d4"] }),
			card({ id: "review", line: ["c4"] }),
		];
		const progressById = new Map<string, CardProgress>([
			["learning", reviewCard({ result: "guided", now })],
			["review", reviewCard({ result: "recalled", now })],
		]);
		const read = (date: Date) =>
			getQueueStats({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				now: date,
			});

		expect(read(now)).toEqual({
			new: 1,
			learning: 1,
			dueReview: 0,
			recalledPercent: 33,
		});
		expect(read(new Date(now.getTime() + 24 * 60 * 60_000)).dueReview).toBe(1);
	});
});
