import { describe, expect, it } from "vitest";

import { runSyncBatch } from "./sync-batch";
import { mergeSyncState } from "./sync-state-merge";
import { emptyMirror } from "./sync-storage";
import { testCard, testState, testStats, testStudy } from "./sync-test-fixtures";
import { createSyncTestServer } from "./sync-test-server";

const t1 = "2026-12-29T10:00:00.000Z";
const s1 = testStudy("study001", "Sicilian", t1);

describe("sync protocol stats and progress", () => {
	it("syncs stats and propagates a local card reset as a tombstone to another device", async () => {
		const server = createSyncTestServer();
		const a1 = await runSyncBatch({
			sessionToken: "t",
			progress: { c1: testCard(t1) },
			studies: [s1],
			stats: testStats(1000),
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		const b1 = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [],
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		expect(a1.stats?.totalPoints).toBe(10);
		expect(b1.progress.c1?.reviews).toBe(1);
		expect(b1.stats?.totalPoints).toBe(10);

		await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [s1],
			stats: testStats(1000),
			mirror: a1.mirror,
			now: Date.parse("2026-12-30T10:00:00.000Z"),
			push: server.push,
			pull: server.pull,
		});
		const bPull = await runSyncBatch({
			sessionToken: "t",
			progress: b1.progress,
			studies: [s1],
			stats: b1.stats,
			mirror: b1.mirror,
			push: server.push,
			pull: server.pull,
		});
		const bMerged = mergeSyncState({
			state: testState([s1], b1.progress),
			progress: bPull.progress,
			progressTombstones: bPull.progressTombstones,
			studyUpdates: bPull.studyUpdates,
			removeIds: bPull.removeIds,
			stats: bPull.stats,
		});
		expect(bMerged.next.progress.c1).toBeUndefined();
	});

	it("uses pull on clean rounds so server seq does not advance", async () => {
		const server = createSyncTestServer();
		const a1 = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [s1],
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		const postsBefore = server.calls.push;
		const seqBefore = server.seq;
		await runSyncBatch({
			sessionToken: "t",
			progress: a1.progress,
			studies: [s1],
			mirror: a1.mirror,
			push: server.push,
			pull: server.pull,
		});
		expect(server.calls.push).toBe(postsBefore);
		expect(server.seq).toBe(seqBefore);
	});
});
