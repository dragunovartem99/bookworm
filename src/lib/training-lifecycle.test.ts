import { describe, expect, it } from "vitest";

import { pickNextCard } from "./queue";
import { reviewCard } from "./scheduler";
import type { CardProgress, TrainingCard, TrainingPosition } from "./types";

function card(id: string, order: number): TrainingCard {
	const move = { id, san: "e4", from: "e2", to: "e4", fen: "", children: [] };
	const position: TrainingPosition = {
		id,
		branchLevel: 0,
		fen: "",
		moves: [move],
		path: [move],
	};

	return { position, move, order };
}

const now = new Date("2026-01-01T00:00:00.000Z");
const later = new Date(now.getTime() + 5_000);

function lifecycleQueue(cards: TrainingCard[], progressById: Map<string, CardProgress>) {
	return (date: Date, force = false) =>
		pickNextCard({
			cards,
			progressFor: (candidate) => progressById.get(candidate.position.id),
			force,
			now: date,
		});
}

describe("training card lifecycle", () => {
	it("keeps learning cards active without timers until recalled without hints", () => {
		const progressById = new Map<string, CardProgress>();
		const select = lifecycleQueue([card("first", 0), card("second", 1)], progressById);

		expect(select(now)?.position.id).toBe("first");
		progressById.set("first", reviewCard({ result: "guided", now }));
		// Just-guided card is already active in learning and due immediately.
		expect(select(now)?.position.id).toBe("first");

		progressById.set(
			"first",
			reviewCard({ progress: progressById.get("first"), result: "recalled", now })
		);
		expect(select(now)?.position.id).toBe("second");
		progressById.set("second", reviewCard({ result: "guided", now: later }));
		expect(select(later)?.position.id).toBe("second");

		progressById.set(
			"second",
			reviewCard({ progress: progressById.get("second"), result: "recalled", now: later })
		);
		expect(select(later)).toBeUndefined();
		expect(select(later, true)).toBeDefined();
	});

	it("serves due reviews ahead of learning cards in both normal and forced modes", () => {
		const progressById = new Map<string, CardProgress>([
			["first", reviewCard({ result: "guided", now })],
			["review", { due: now.toISOString(), interval: 2, reviews: 1, lapses: 0 }],
		]);
		const select = lifecycleQueue([card("review", 0), card("first", 1)], progressById);

		expect(select(now, false)?.position.id).toBe("review");
		expect(select(now, true)?.position.id).toBe("review");
	});
});
