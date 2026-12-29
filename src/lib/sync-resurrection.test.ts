import { describe, expect, it } from "vitest";

import { runSyncBatch } from "./sync-batch";
import { emptyMirror } from "./sync-storage";
import { testStudy } from "./sync-test-fixtures";
import { createSyncTestServer } from "./sync-test-server";

describe("study sync convergence and tombstones", () => {
	it("does not resurrect a tombstoned study when local mirror was lost (cursor = 0)", async () => {
		const server = createSyncTestServer();
		const s1 = testStudy("study001", "Doomed", "2026-12-01T00:00:00.000Z");
		const a1 = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [s1],
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [],
			mirror: a1.mirror,
			now: Date.parse("2026-12-29T00:00:00.000Z"),
			push: server.push,
			pull: server.pull,
		});
		const aLost = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [s1],
			mirror: emptyMirror(),
			now: Date.parse("2026-12-30T00:00:00.000Z"),
			push: server.push,
			pull: server.pull,
		});
		const fresh = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [],
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		expect(aLost.removeIds).toContain("study001");
		expect(fresh.fetchIds).not.toContain("study001");
	});

	it("applies a newer server study title without pushing it back", async () => {
		const server = createSyncTestServer();
		const local = testStudy("study001", "Old title", "2026-12-20T00:00:00.000Z");
		const a1 = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [local],
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [testStudy("study001", "New title", "2026-12-29T00:00:00.000Z")],
			mirror: emptyMirror(),
			push: server.push,
			pull: server.pull,
		});
		const pulled = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [local],
			mirror: a1.mirror,
			push: server.push,
			pull: server.pull,
		});
		const remoteUpdated = Date.parse("2026-12-29T00:00:00.000Z");
		const updatedLocal = {
			...local,
			title: "New title",
			updatedAt: new Date(remoteUpdated).toISOString(),
		};
		const next = await runSyncBatch({
			sessionToken: "t",
			progress: {},
			studies: [updatedLocal],
			mirror: pulled.mirror,
			push: server.push,
			pull: server.pull,
		});
		expect(pulled.studyUpdates[0]?.title).toBe("New title");
		expect(next.mirror.syncedStudies.study001?.title).toBe("New title");
	});
});
