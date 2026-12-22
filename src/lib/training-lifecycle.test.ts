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

describe("training card lifecycle", () => {
	it("mixes delayed learning with new cards and starts learning when new runs out", () => {
		const now = new Date("2026-01-01T00:00:00.000Z");
		const cards = [card("first", 0), card("second", 1)];
		const progressById = new Map<string, CardProgress>();
		const select = (date: Date) =>
			pickNextCard({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				force: false,
				now: date,
			});

		expect(select(now)?.position.id).toBe("first");

		progressById.set("first", reviewCard({ result: "guided", now }));
		expect(select(now)?.position.id).toBe("second");

		const recallAt = new Date(now.getTime() + 10 * 60_000);
		expect(select(recallAt)?.position.id).toBe("first");

		progressById.set("second", reviewCard({ result: "guided", now }));
		expect(select(now)?.position.id).toBe("first");

		progressById.set(
			"first",
			reviewCard({ progress: progressById.get("first"), result: "recalled", now: recallAt })
		);
		expect(select(recallAt)?.position.id).toBe("second");
	});
});
