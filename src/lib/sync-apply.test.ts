import { describe, expect, it } from "vitest";

import { mergeIncomingProgress } from "./sync-apply";
import type { CardProgress } from "./types";

const card = (overrides: Partial<CardProgress> = {}): CardProgress => ({
	due: "2026-01-02T00:00:00.000Z",
	interval: 1,
	reviews: 1,
	lapses: 0,
	lastReviewed: "2026-01-01T00:00:00.000Z",
	...overrides,
});

describe("mergeIncomingProgress", () => {
	it("keeps the current map reference when nothing changes", () => {
		const current = { a: card() };

		expect(mergeIncomingProgress({ current, incoming: { a: card() } })).toBe(current);
		expect(mergeIncomingProgress({ current, incoming: {} })).toBe(current);
	});

	it("updates newer cards without mutating the current map", () => {
		const current = { a: card(), b: card() };
		const newer = card({
			reviews: 2,
			lastReviewed: "2026-01-03T00:00:00.000Z",
			due: "2026-01-04T00:00:00.000Z",
		});

		const merged = mergeIncomingProgress({ current, incoming: { a: newer } });

		expect(merged).not.toBe(current);
		expect(merged.a).toBe(newer);
		expect(merged.b).toBe(current.b);
		expect(current.a.reviews).toBe(1);
	});
});
