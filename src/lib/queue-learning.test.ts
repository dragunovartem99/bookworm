import { describe, expect, it } from "vitest";

import { pickNextCard } from "./queue";
import { reviewCard } from "./scheduler";
import type { CardProgress, TrainingCard } from "./types";

function card(id: string, order: number): TrainingCard {
	const move = {
		id,
		san: id,
		from: "e2",
		to: "e4",
		fen: "",
		children: [],
	};
	const position = { id, branchLevel: 0, fen: "", moves: [move], path: [move] };

	return { position, move, order };
}

const now = new Date("2026-01-01T12:00:00.000Z");

function reader(cards: TrainingCard[], progressById: Map<string, CardProgress>) {
	return (at: Date) =>
		pickNextCard({
			cards,
			progressFor: (candidate) => progressById.get(candidate.position.id),
			force: false,
			now: at,
		});
}

describe("pickNextCard learning priority", () => {
	it("returns a failed card ahead of older due reviews, then graduates it on recall", () => {
		const cards = [card("mainline", 0), card("branch", 1)];
		const progressById = new Map<string, CardProgress>([
			["mainline", { due: "2025-12-01T00:00:00.000Z", interval: 3, reviews: 2, lapses: 0 }],
			["branch", { due: "2025-12-20T00:00:00.000Z", interval: 2, reviews: 1, lapses: 0 }],
		]);
		progressById.set(
			"branch",
			reviewCard({ progress: progressById.get("branch"), result: "failed", now })
		);
		const read = reader(cards, progressById);

		expect(read(now)?.position.id).toBe("branch");

		progressById.set(
			"branch",
			reviewCard({ progress: progressById.get("branch"), result: "recalled", now })
		);

		expect(progressById.get("branch")?.interval).toBe(1);
		expect(read(now)?.position.id).toBe("mainline");
	});

	it("prioritizes due 10-minute learning cards over reviews, but not while they wait", () => {
		const cards = [card("review", 0), card("learning", 1)];
		const progressById = new Map<string, CardProgress>([
			["review", { due: "2025-12-01T00:00:00.000Z", interval: 3, reviews: 2, lapses: 0 }],
			["learning", reviewCard({ result: "guided", now })],
		]);
		const read = reader(cards, progressById);

		expect(read(now)?.position.id).toBe("review");
		expect(read(new Date(now.getTime() + 10 * 60_000))?.position.id).toBe("learning");
	});
});
