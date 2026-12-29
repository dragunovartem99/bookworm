import { describe, expect, it } from "vitest";

import { runSyncBatch } from "./sync-batch";
import { isEpochReset } from "./sync-epoch";
import { mergeSyncState } from "./sync-state-merge";
import { emptyMirror, parseStoredSync, storedToMirror } from "./sync-storage";
import { testCard, testState, testStats, testStudy } from "./sync-test-fixtures";
import { createSyncTestServer } from "./sync-test-server";

const t1 = "2026-12-29T10:00:00.000Z";
const s1 = testStudy("study001", "Sicilian", t1);

async function clearsLocalProgressAndStatsOnServerDrop() {
	const server = createSyncTestServer();
	const first = await runSyncBatch({
		sessionToken: "t",
		progress: { c1: testCard(t1) },
		studies: [s1],
		stats: testStats(1000),
		mirror: emptyMirror(),
		push: server.push,
		pull: server.pull,
	});
	expect(first.mirror.epoch).toBe("epoch-1");

	server.resetDatabase();
	const after = await runSyncBatch({
		sessionToken: "t",
		progress: first.progress,
		studies: [s1],
		stats: first.stats,
		mirror: first.mirror,
		push: server.push,
		pull: server.pull,
	});

	expect(after.epochReset).toBe(true);
	expect(after.mirror.epoch).toBe("epoch-2");
	const state = { ...testState([s1], first.progress), stats: first.stats };
	const merged = mergeSyncState({
		state,
		progress: after.progress,
		progressTombstones: after.progressTombstones,
		studyUpdates: after.studyUpdates,
		removeIds: after.removeIds,
		stats: after.stats,
		epochReset: after.epochReset,
	});
	expect(merged.next.progress).toEqual({});
	expect("stats" in merged.next).toBe(false);
	expect(merged.next.studies.map((s) => s.id)).toEqual(["study001"]);

	const serverState = await server.pull({ sessionToken: "t", since: 0 });
	expect(serverState.progress).toEqual([]);
	expect(serverState.stats).toBeUndefined();
}

async function adoptsEpochWithoutWipingWhenClientHasNone() {
	const server = createSyncTestServer();
	const first = await runSyncBatch({
		sessionToken: "t",
		progress: { c1: testCard(t1) },
		studies: [s1],
		stats: testStats(1000),
		mirror: emptyMirror(),
		push: server.push,
		pull: server.pull,
	});

	const after = await runSyncBatch({
		sessionToken: "t",
		progress: first.progress,
		studies: [s1],
		stats: first.stats,
		mirror: { ...first.mirror, epoch: undefined },
		push: server.push,
		pull: server.pull,
	});
	expect(after.epochReset).toBeUndefined();
	expect(after.progress.c1).toBeDefined();
	expect(after.mirror.epoch).toBe("epoch-1");
}

function epochDetectionWorks() {
	expect(isEpochReset({ mirrorEpoch: "a", serverEpoch: "b" })).toBe(true);
	expect(isEpochReset({ mirrorEpoch: "a", serverEpoch: "a" })).toBe(false);
	expect(isEpochReset({ mirrorEpoch: undefined, serverEpoch: "b" })).toBe(false);
	expect(isEpochReset({ mirrorEpoch: "a", serverEpoch: undefined })).toBe(false);
}

function epochSurvivesStoredSyncRoundTrip() {
	const stored = {
		...emptyMirror(),
		version: 2 as const,
		user: { id: "u1", username: "alice" },
		sessionToken: "tok",
		sessionExpiresAt: 9999,
		cursor: 3,
		epoch: "epoch-x",
	};
	expect(storedToMirror(stored).epoch).toBe("epoch-x");
	expect(parseStoredSync(stored)?.epoch).toBe("epoch-x");
}

describe("sync epoch", () => {
	it("only treats two known and different epochs as a reset", epochDetectionWorks);
	it("persists epoch through stored sync round-trips", epochSurvivesStoredSyncRoundTrip);
	it("clears local progress and stats on DB drop", clearsLocalProgressAndStatsOnServerDrop);
	it("adopts epoch without wiping for legacy mirrors", adoptsEpochWithoutWipingWhenClientHasNone);
});
