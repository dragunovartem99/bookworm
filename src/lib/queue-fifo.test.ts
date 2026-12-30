import { describe, expect, it } from "vitest";

import { pickNextCard } from "./queue";
import { reviewCard } from "./scheduler";
import type { CardProgress, TrainingCard } from "./types";

const now = new Date("2026-01-01T12:00:00.000Z");

function card(id: string, order: number): TrainingCard {
	const move = { id, san: id, from: "e2", to: "e4", fen: "", children: [] };
	const position = { id, branchLevel: 0, fen: "", moves: [move], path: [move] };
	return { position, move, order };
}

function guided(at: number): CardProgress {
	return reviewCard({ result: "guided", now: new Date(now.getTime() - at) });
}

describe("learning queue FIFO", () => {
	it("serves learning cards without timers in due order before reviews", () => {
		const cards = [card("review", 0), card("later", 1), card("earlier", 2), card("legacy", 3)];
		const progressById = new Map<string, CardProgress>([
			["review", { due: "2025-12-01", interval: 3, reviews: 2, lapses: 0 }],
			["later", guided(60_000)],
			["earlier", guided(120_000)],
			["legacy", { due: "2026-01-01T12:10:00.000Z", interval: 0, reviews: 0, lapses: 0 }],
		]);
		const read = () =>
			pickNextCard({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				force: false,
				now,
			});
		const recall = (id: string) =>
			progressById.set(
				id,
				reviewCard({ progress: progressById.get(id), result: "recalled", now })
			);

		expect(read()?.position.id).toBe("earlier");
		recall("earlier");
		expect(read()?.position.id).toBe("later");
		recall("later");
		expect(read()?.position.id).toBe("legacy");
		recall("legacy");
		expect(read()?.position.id).toBe("review");
	});

	it("brings a fresh mistake ahead of older guided learning cards", () => {
		const cards = [card("guided-old", 0), card("mistake", 1), card("guided-new", 2)];
		const progressById = new Map<string, CardProgress>([["guided-old", guided(600_000)]]);
		const read = () =>
			pickNextCard({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				force: false,
				now: new Date(),
			})?.position.id;

		progressById.set(
			"mistake",
			reviewCard({ progress: guided(300_000), result: "failed", now: new Date() })
		);
		progressById.set("guided-new", reviewCard({ result: "guided", now }));

		expect(read()).toBe("mistake");
		progressById.set(
			"mistake",
			reviewCard({
				progress: progressById.get("mistake"),
				result: "recalled",
				now: new Date(),
			})
		);
		expect(read()).toBe("guided-old");
	});
});
