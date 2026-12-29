import { describe, expect, it } from "vitest";

import { runSyncBatch } from "./sync-batch";
import { emptyMirror } from "./sync-storage";
import type { SyncPush, SyncResponse } from "./sync-types";
import type { UserStats } from "./types";

describe("runSyncBatch gamification stats", () => {
	it("syncs LWW stats between two devices and avoids resending clean stats", async () => {
		let serverStats: (UserStats & { seq: number }) | undefined;
		let seq = 0;
		const pushed: (UserStats | undefined)[] = [];
		const push = async ({
			body,
		}: {
			sessionToken: string;
			body: SyncPush;
		}): Promise<SyncResponse> => {
			pushed.push(body.stats);
			const batchSeq = ++seq;
			if (body.stats && (!serverStats || body.stats.updatedAt >= serverStats.updatedAt)) {
				serverStats = { ...body.stats, seq: batchSeq };
			}
			const stats =
				serverStats && serverStats.seq > body.since
					? (({ seq: _seq, ...rest }) => rest)(serverStats)
					: undefined;
			return { seq: batchSeq, studies: [], progress: [], ...(stats ? { stats } : {}) };
		};

		const a1 = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [],
			stats: { totalPoints: 10, streakDays: 1, lastDay: "2026-12-29", updatedAt: 1000 },
			mirror: emptyMirror(),
			push,
		});
		expect(a1.stats?.totalPoints).toBe(10);

		const b1 = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [],
			mirror: emptyMirror(),
			push,
		});
		expect(b1.stats).toEqual({
			totalPoints: 10,
			streakDays: 1,
			lastDay: "2026-12-29",
			updatedAt: 1000,
		});

		// Clean second sync on device A does not push stats again.
		await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [],
			stats: a1.stats,
			mirror: a1.mirror,
			push,
		});
		expect(pushed.at(-1)).toBeUndefined();
	});
});
