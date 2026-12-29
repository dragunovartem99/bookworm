import { describe, expect, it } from "vitest";

import { cardKey, isDue, nextDue, reviewCard } from "./scheduler";

const now = new Date("2026-01-01T12:00:00.000Z");

describe("reviewCard", () => {
	it("schedules a recalled card for tomorrow", () => {
		expect(reviewCard({ result: "recalled", now })).toEqual({
			due: "2026-01-02T12:00:00.000Z",
			interval: 1,
			reviews: 1,
			lapses: 0,
			lastReviewed: now.toISOString(),
		});
	});

	it("doubles the interval when recalled after the due date", () => {
		const first = reviewCard({ result: "recalled", now });
		const nextDay = new Date(now.getTime() + 24 * 60 * 60_000 + 60_000);
		const second = reviewCard({ progress: first, result: "recalled", now: nextDay });

		expect(second.interval).toBe(2);
		expect(second.reviews).toBe(2);
		expect(Date.parse(second.due)).toBe(nextDay.getTime() + 2 * 24 * 60 * 60_000);
	});

	it("schedules a guided card for unaided recall in ten minutes", () => {
		const card = reviewCard({ result: "guided", now });

		expect(card.due).toBe("2026-01-01T12:10:00.000Z");
		expect(card.interval).toBe(0);
		expect(card.reviews).toBe(0);
		const dueAt = new Date(now.getTime() + 11 * 60_000);
		expect(reviewCard({ progress: card, result: "recalled", now: dueAt }).interval).toBe(1);
	});

	it("makes a mistake immediately available for another attempt", () => {
		const card = reviewCard({ result: "failed", now });

		expect(card.due).toBe(now.toISOString());
		expect(isDue({ progress: card, now })).toBe(true);
		expect(card.interval).toBe(0);
		expect(card.lapses).toBe(1);
	});
});

describe("reviewCard early practice", () => {
	it("never moves due or interval on repeated early practice of graduated cards", () => {
		const first = reviewCard({ result: "recalled", now });
		let card = first;
		for (let i = 1; i <= 100; i++) {
			card = reviewCard({
				progress: card,
				result: "recalled",
				now: new Date(now.getTime() + i * 60_000),
			});
		}
		expect(card.due).toBe(first.due);
		expect(card.interval).toBe(1);
		expect(card.reviews).toBe(1);
	});

	it("graduates a learning card on early unaided recall", () => {
		const learning = reviewCard({ result: "guided", now });
		const recallAt = new Date(now.getTime() + 60_000);
		const early = reviewCard({ progress: learning, result: "recalled", now: recallAt });

		expect(early.interval).toBe(1);
		expect(early.reviews).toBe(1);
		expect(Date.parse(early.due)).toBe(recallAt.getTime() + 24 * 60 * 60_000);
	});
});

describe("card scheduling helpers", () => {
	it("creates separate keys for colors and positions", () => {
		const base = { studyId: "study", chapterId: "chapter", moveId: "0.1" };

		expect(cardKey({ ...base, color: "white" })).not.toBe(cardKey({ ...base, color: "black" }));
	});

	it("checks due dates and finds the next one", () => {
		const card = reviewCard({ result: "recalled", now });

		expect(isDue({ progress: card, now })).toBe(false);
		expect(isDue({ now })).toBe(false);
		expect(nextDue({ cards: [card], now })?.toISOString()).toBe(card.due);
	});
});
