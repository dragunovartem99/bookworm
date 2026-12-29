import { describe, expect, it } from "vitest";

import { applySyncProgress, collectDirtyProgress } from "./sync-merge";
import type { CardProgress } from "./types";

function card(reviewedAt: string, interval = 1): CardProgress {
	return {
		due: "2026-02-01T00:00:00.000Z",
		interval,
		reviews: 2,
		lapses: 0,
		lastReviewed: reviewedAt,
	};
}

const t1 = "2026-01-01T10:00:00.000Z";
const t2 = "2026-01-01T11:00:00.000Z";

describe("sync progress merge", () => {
	it("detects only changed cards and merges per-card by lastReviewed", () => {
		const local = { a: card(t2, 4), b: card(t1, 1) };
		const synced = { a: card(t1, 1), b: card(t1, 1) };
		const dirty = collectDirtyProgress({ progress: local, syncedProgress: synced });

		expect(dirty.map((d) => d.cardKey)).toEqual(["a"]);
		expect(dirty[0]?.reviewedAt).toBe(Date.parse(t2));

		const merged = applySyncProgress({
			localProgress: local,
			syncedProgress: synced,
			serverProgress: [
				{
					cardKey: "b",
					dueAt: Date.parse(t2),
					interval: 5,
					reviews: 3,
					lapses: 0,
					reviewedAt: Date.parse(t2),
				},
			],
			pushedKeys: new Set(["a"]),
		});

		expect(merged.progress["a"]?.interval).toBe(4);
		expect(merged.progress["b"]?.interval).toBe(5);
		expect(
			collectDirtyProgress({
				progress: merged.progress,
				syncedProgress: merged.syncedProgress,
			})
		).toEqual([]);
	});

	it("keeps a review made while sync was in flight dirty for the next round", () => {
		const initial = { a: card(t1, 1) };
		const confirmed = {
			cardKey: "a",
			dueAt: Date.parse(t1),
			interval: 1,
			reviews: 1,
			lapses: 0,
			reviewedAt: Date.parse(t1),
		};
		const merged = applySyncProgress({
			localProgress: { a: card(t2, 4) },
			syncedProgress: initial,
			serverProgress: [confirmed],
			pushedKeys: new Set(["a"]),
		});

		expect(merged.progress["a"]?.interval).toBe(4);
		expect(
			collectDirtyProgress({
				progress: merged.progress,
				syncedProgress: merged.syncedProgress,
			})
		).toHaveLength(1);
	});
});
