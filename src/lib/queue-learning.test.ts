import { describe, expect, it } from "vitest";

import { pickNextCard } from "./queue";
import { reviewCard } from "./scheduler";
import type { CardProgress, TrainingCard } from "./types";

function card(id: string, order: number): TrainingCard {
	const move = { id, san: id, from: "e2", to: "e4", fen: "", children: [] };
	const position = { id, branchLevel: 0, fen: "", moves: [move], path: [move] };

	return { position, move, order };
}

const now = new Date("2026-01-01T12:00:00.000Z");

function reader(cards: TrainingCard[], progressById: Map<string, CardProgress>) {
	return (force = false, at: Date = now) =>
		pickNextCard({
			cards,
			progressFor: (candidate) => progressById.get(candidate.position.id),
			force,
			now: at,
		})?.position.id;
}

describe("pickNextCard priority", () => {
	it("serves all due reviews before learning cards and graduates a failed card on later recall", () => {
		const cards = [card("due", 0), card("branch", 1)];
		const progressById = new Map<string, CardProgress>([
			["due", { due: "2025-12-01T00:00:00.000Z", interval: 3, reviews: 2, lapses: 0 }],
			["branch", { due: "2025-12-20T00:00:00.000Z", interval: 2, reviews: 1, lapses: 0 }],
		]);
		progressById.set(
			"branch",
			reviewCard({ progress: progressById.get("branch"), result: "failed", now })
		);
		const read = reader(cards, progressById);

		expect(read()).toBe("due");

		progressById.set(
			"due",
			reviewCard({ progress: progressById.get("due"), result: "recalled", now })
		);
		expect(read()).toBe("branch");

		progressById.set(
			"branch",
			reviewCard({ progress: progressById.get("branch"), result: "recalled", now })
		);
		expect(progressById.get("branch")?.interval).toBe(1);
		expect(read()).toBeUndefined();
	});

	it("never serves new cards during extra practice of already studied cards", () => {
		const cards = [card("fresh", 0), card("review", 1)];
		const progressById = new Map<string, CardProgress>([
			["review", { due: "2026-01-05", interval: 5, reviews: 4, lapses: 0 }],
		]);
		const read = reader(cards, progressById);

		expect(read(true)).toBe("review");
		expect(read(false)).toBe("fresh");
	});
});
