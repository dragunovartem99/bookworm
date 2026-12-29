import { describe, expect, it } from "vitest";

import { runSyncBatch } from "./sync-batch";
import { emptyMirror } from "./sync-storage";
import type { RemoteCard, SyncPush, SyncResponse } from "./sync-types";
import type { CardProgress } from "./types";

describe("runSyncBatch", () => {
	it("merges two devices through a simulated seq-cursor server without losing progress", async () => {
		const rows = new Map<string, RemoteCard & { seq: number }>();
		let seq = 0;
		const push = async ({
			body,
		}: {
			sessionToken: string;
			body: SyncPush;
		}): Promise<SyncResponse> => {
			const batchSeq = ++seq;
			for (const card of body.progress) {
				const prev = rows.get(card.cardKey);
				if (!prev || card.reviewedAt >= prev.reviewedAt)
					rows.set(card.cardKey, { ...card, seq: batchSeq });
			}
			return {
				seq: batchSeq,
				studies: [],
				progress: [...rows.values()]
					.filter((row) => row.seq > body.since)
					.map(({ seq: _seq, ...rest }) => rest),
			};
		};

		const deviceA = await runSyncBatch({
			sessionToken: "tokA",
			progress: {
				c1: {
					due: "2026-01-02T00:00:00.000Z",
					interval: 2,
					reviews: 1,
					lapses: 0,
					lastReviewed: "2026-01-01T10:00:00.000Z",
				},
			},
			studies: [],
			mirror: emptyMirror(),
			push,
		});
		expect(deviceA.mirror.cursor).toBe(1);

		// Device B has a fresh mirror (cursor 0), pushes its own card and pulls A's card.
		const deviceB = await runSyncBatch({
			sessionToken: "tokB",
			progress: {
				c2: {
					due: "2026-01-03T00:00:00.000Z",
					interval: 1,
					reviews: 1,
					lapses: 0,
					lastReviewed: "2026-01-01T11:00:00.000Z",
				},
			},
			studies: [],
			mirror: emptyMirror(),
			push,
		});
		expect(Object.keys(deviceB.progress).toSorted()).toEqual(["c1", "c2"]);

		// Incremental pull by device A from its cursor gets only what B added.
		const deviceANext = await runSyncBatch({
			sessionToken: "tokA",
			progress: deviceA.progress,
			studies: [],
			mirror: deviceA.mirror,
			push,
		});
		expect(deviceANext.mirror.cursor).toBe(3);
		expect(Object.keys(deviceANext.progress).toSorted()).toEqual(["c1", "c2"]);
	});
});
