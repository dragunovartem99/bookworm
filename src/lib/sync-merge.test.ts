import { describe, expect, it } from "vitest";

import { applySyncProgress, cardToRemote, collectDirtyProgress } from "./sync-merge";
import type { RemoteCard } from "./sync-types";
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
	it("detects dirty cards and adopts server-confirmed values into the mirror", () => {
		const local = { a: card(t2, 4), b: card(t1, 1) };
		const synced: Record<string, RemoteCard> = {
			a: cardToRemote("a", card(t1, 1)),
			b: cardToRemote("b", card(t1, 1)),
		};
		const dirty = collectDirtyProgress({ progress: local, syncedProgress: synced });
		expect(dirty.map((d) => d.cardKey)).toEqual(["a"]);

		const merged = applySyncProgress({
			localProgress: local,
			syncedProgress: synced,
			serverProgress: [
				{ ...cardToRemote("b", card(t2, 5)), reviews: 3 },
				cardToRemote("a", card(t2, 4)),
			],
		});
		expect(merged.progress.a?.interval).toBe(4);
		expect(merged.progress.b?.interval).toBe(5);
		expect(
			collectDirtyProgress({
				progress: merged.progress,
				syncedProgress: merged.syncedProgress,
			})
		).toEqual([]);
	});

	it("keeps in-flight newer local reviews dirty against the server mirror", () => {
		const confirmed = cardToRemote("a", card(t1, 1));
		const merged = applySyncProgress({
			localProgress: { a: card(t2, 4) },
			syncedProgress: { a: confirmed },
			serverProgress: [confirmed],
		});
		expect(merged.progress.a?.interval).toBe(4);
		expect(
			collectDirtyProgress({
				progress: merged.progress,
				syncedProgress: merged.syncedProgress,
			})
		).toHaveLength(1);
	});

	it("turns local resets into tombstones and never resurrects them from the mirror", () => {
		const synced = { a: cardToRemote("a", card(t1, 2)) };
		const tombstones = collectDirtyProgress({
			progress: {},
			syncedProgress: synced,
			now: Date.parse(t2),
		});
		expect(tombstones).toEqual([
			expect.objectContaining({ cardKey: "a", deleted: true, reviewedAt: Date.parse(t2) }),
		]);

		const merged = applySyncProgress({
			localProgress: {},
			syncedProgress: synced,
			serverProgress: tombstones,
		});
		expect(merged.progress).toEqual({});
		expect(
			collectDirtyProgress({
				progress: merged.progress,
				syncedProgress: merged.syncedProgress,
			})
		).toEqual([]);
	});
});
