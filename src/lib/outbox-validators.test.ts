import { describe, expect, it } from "vitest";

import { MAX_CARD_KEY_LENGTH } from "./outbox";
import { isRecord, readCard, readReset, readStats, readStudy } from "./outbox-validators";

describe("outbox wire validators", () => {
	it("reads valid records and applies protocol defaults", () => {
		expect(readStudy({ studyId: "study001", title: "Study", updatedAt: 1 })).toEqual({
			studyId: "study001",
			title: "Study",
			color: "white",
			deleted: false,
			updatedAt: 1,
		});
		expect(
			readCard({
				cardKey: "study001:c1:white:e2e4",
				dueAt: 1,
				interval: 1,
				reviews: 2,
				lapses: 0,
				reviewedAt: 3,
			})
		).toMatchObject({ cardKey: "study001:c1:white:e2e4", deleted: false });
		expect(readReset({ prefix: "study001:", resetAt: 4 })).toEqual({
			prefix: "study001:",
			resetAt: 4,
		});
		expect(
			readStats({ totalPoints: 10, streakDays: 2, lastDay: "2026-01-01", updatedAt: 5 })
		).toEqual({ totalPoints: 10, streakDays: 2, lastDay: "2026-01-01", updatedAt: 5 });
	});

	it("rejects malformed records and oversized card keys", () => {
		expect(isRecord([])).toBe(false);
		expect(readStudy(null)).toBeUndefined();
		expect(readStudy({ studyId: "study001", title: 1, updatedAt: 1 })).toBeUndefined();
		expect(readCard({ cardKey: "", dueAt: 1 })).toBeUndefined();
		expect(
			readCard({
				cardKey: "x".repeat(MAX_CARD_KEY_LENGTH + 1),
				dueAt: 1,
				interval: 1,
				reviews: 1,
				lapses: 0,
				reviewedAt: 1,
			})
		).toBeUndefined();
		expect(readReset({ prefix: "study", resetAt: "now" })).toBeUndefined();
		expect(readStats({ totalPoints: 10 })).toBeUndefined();
	});
});
