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
const tenMinutesLater = new Date(now.getTime() + 10 * 60_000);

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
	it("waits for the 10-minute deadline once no new cards remain", () => {
		const progressById = new Map<string, CardProgress>();
		const select = lifecycleQueue([card("first", 0), card("second", 1)], progressById);

		expect(select(now)?.position.id).toBe("first");
		progressById.set("first", reviewCard({ result: "guided", now }));
		expect(select(now)?.position.id).toBe("second");

		progressById.set("second", reviewCard({ result: "guided", now }));
		expect(select(now)).toBeUndefined();
		expect(select(tenMinutesLater)?.position.id).toBe("first");
	});

	it("keeps early practice rotating without delaying graduation once due", () => {
		const progressById = new Map<string, CardProgress>();
		const select = lifecycleQueue([card("first", 0), card("second", 1)], progressById);
		progressById.set("first", reviewCard({ result: "guided", now }));
		progressById.set(
			"second",
			reviewCard({ result: "guided", now: new Date(now.getTime() - 60_000) })
		);

		const earlyAt = new Date(now.getTime() + 60_000);
		expect(select(earlyAt, true)?.position.id).toBe("second");

		progressById.set(
			"second",
			reviewCard({ progress: progressById.get("second"), result: "recalled", now: earlyAt })
		);
		expect(select(earlyAt)).toBeUndefined();
		expect(select(earlyAt, true)?.position.id).toBe("first");

		const secondDueAt = new Date(tenMinutesLater.getTime() - 60_000);
		expect(select(secondDueAt)?.position.id).toBe("second");
		progressById.set(
			"second",
			reviewCard({
				progress: progressById.get("second"),
				result: "recalled",
				now: secondDueAt,
			})
		);
		expect(progressById.get("second")?.interval).toBe(1);
		expect(select(secondDueAt)?.position.id).toBeUndefined();
	});
});
