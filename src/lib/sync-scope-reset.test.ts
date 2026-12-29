import { describe, expect, it } from "vitest";

import { resetLocalProgress, reviewLocalCard } from "./local-edits";
import { emptyOutbox } from "./outbox";
import { emptyState, parseOutbox } from "./storage";
import { upsertLocalStudies } from "./study-edits";
import { cardKey, makeSyncClient, testStudy } from "./sync-test-client";
import { createSyncTestServer } from "./sync-test-server";

const chapterKey2 = "study001:c1:white:e7e5";
const postResetKey = "study001:c1:white:g1f3";

describe("scope resets", () => {
	it("queues one scope watermark instead of per-card tombstones", () => {
		let snapshot = { state: emptyState(), outbox: emptyOutbox() };
		snapshot = upsertLocalStudies({ ...snapshot, incoming: [testStudy("study001")] });
		const reviewedAt = new Date("2026-12-29T09:00:00Z");
		snapshot = reviewLocalCard({
			...snapshot,
			key: cardKey,
			result: "recalled",
			now: reviewedAt,
		});
		snapshot = reviewLocalCard({
			...snapshot,
			key: chapterKey2,
			result: "recalled",
			now: reviewedAt,
		});

		const reset = resetLocalProgress({
			...snapshot,
			studyId: "study001",
			chapterId: "c1",
			now: Date.parse("2026-12-29T10:00:00Z"),
		});

		expect(reset.state.progress).toEqual({});
		expect(Object.keys(reset.outbox.cards)).toHaveLength(0);
		expect(Object.values(reset.outbox.resets).map((entry) => entry.value)).toEqual([
			{ prefix: "study001:c1:", resetAt: Date.parse("2026-12-29T10:00:00Z") },
		]);
	});

	it("beats offline unsynced older reviews even after reload, while keeping newer reviews", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({ ...a.current, incoming: [testStudy("study001")] });
		a.current = reviewLocalCard({
			...a.current,
			key: cardKey,
			result: "recalled",
			now: new Date("2026-12-29T09:00:00Z"),
		});
		await a.sync();

		// Device B has an older offline review of a card the server has never seen.
		const b = makeSyncClient(server);
		await b.sync();
		b.current = reviewLocalCard({
			...b.current,
			key: chapterKey2,
			result: "recalled",
			now: new Date("2026-12-29T09:30:00Z"),
		});

		const resetAt = Date.parse("2026-12-29T10:00:00Z");
		a.current = resetLocalProgress({
			...a.current,
			studyId: "study001",
			chapterId: "c1",
			now: resetAt,
		});
		await a.sync();
		expect(Object.keys(a.current.outbox.resets)).toHaveLength(0);

		// Simulate a reload of A from persisted state/outbox after the reset was acked.
		const reloadedA = makeSyncClient(server, parseStateForTest(a.current.state));
		reloadedA.current = {
			state: parseStateForTest(a.current.state),
			outbox: parseOutbox(JSON.parse(JSON.stringify(a.current.outbox))),
		};

		await b.sync();
		expect(b.current.state.progress[cardKey]).toBeUndefined();
		expect(b.current.state.progress[chapterKey2]).toBeUndefined();
		expect(Object.keys(b.current.outbox.cards)).toHaveLength(0);

		// A review created after the reset timestamp is allowed to live normally.
		b.current = reviewLocalCard({
			...b.current,
			key: postResetKey,
			result: "recalled",
			now: new Date("2026-12-29T11:00:00Z"),
		});
		await b.sync();
		await reloadedA.sync();
		expect(reloadedA.current.state.progress[postResetKey]?.lastReviewed).toBe(
			"2026-12-29T11:00:00.000Z"
		);
		expect(reloadedA.current.state.progress[cardKey]).toBeUndefined();
		expect(reloadedA.current.state.progress[chapterKey2]).toBeUndefined();
	});
});

function parseStateForTest(state: unknown) {
	return JSON.parse(JSON.stringify(state)) as ReturnType<typeof emptyState>;
}
