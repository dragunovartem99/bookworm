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
	it("serves learning cards in FIFO due order once due reviews are cleared", () => {
		const cards = [card("review", 0), card("later", 1), card("earlier", 2)];
		const progressById = new Map<string, CardProgress>([
			["review", { due: "2025-12-01", interval: 3, reviews: 2, lapses: 0 }],
			["later", guided(60_000)],
			["earlier", guided(120_000)],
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

		expect(read()?.position.id).toBe("review");
		recall("review");
		expect(read()?.position.id).toBe("earlier");
		recall("earlier");
		expect(read()?.position.id).toBe("later");
		recall("later");
		expect(read()).toBeUndefined();
	});

	it("sends a just-corrected mistake to the back of the learning FIFO instead of looping on it", () => {
		const cards = [card("guided-old", 0), card("mistake", 1)];
		const progressById = new Map<string, CardProgress>([["guided-old", guided(600_000)]]);
		const read = () =>
			pickNextCard({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				force: false,
				now,
			})?.position.id;

		const failedAt = new Date(now.getTime() - 60_000);
		progressById.set("mistake", reviewCard({ result: "failed", now: failedAt }));
		progressById.set(
			"mistake",
			reviewCard({
				progress: progressById.get("mistake"),
				result: "guided",
				now: failedAt,
			})
		);
		expect(progressById.get("guided-old")!.due < progressById.get("mistake")!.due).toBe(true);
		expect(read()).toBe("guided-old");
	});
});
