import { describe, expect, it } from "vitest";

import { reviewLocalCard, resetLocalProgress } from "./local-edits";
import { removeLocalStudy, upsertLocalStudies } from "./study-edits";
import { cardKey, makeSyncClient, testStudy } from "./sync-test-client";
import { createSyncTestServer } from "./sync-test-server";

describe("outbox sync engine: multi-device convergence", () => {
	it("never deletes server studies or progress when a fresh second device syncs", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({ ...a.current, incoming: [testStudy("study001")] });
		a.current = reviewLocalCard({ ...a.current, key: cardKey, result: "recalled" });
		await a.sync();

		const b = makeSyncClient(server);
		const bResult = await b.sync();
		expect(bResult.fetchIds).toEqual(["study001"]);
		expect(bResult.removeIds).toEqual([]);
		expect(Object.keys(b.current.state.progress)).toEqual([cardKey]);
		expect(b.sentBodies.every((body) => body.studies.length === 0)).toBe(true);

		const aSecond = await a.sync();
		expect(aSecond.removeIds).toEqual([]);
		expect(a.current.state.studies.map((s) => s.id)).toEqual(["study001"]);
		expect(Object.keys(a.current.state.progress)).toEqual([cardKey]);
	});

	it("never treats an undownloaded study as deleted on later sync rounds", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({ ...a.current, incoming: [testStudy("study001")] });
		a.current = reviewLocalCard({ ...a.current, key: cardKey, result: "recalled" });
		await a.sync();

		const b = makeSyncClient(server);
		await b.sync(); // study PGN download intentionally not performed
		await b.sync();
		const aNext = await a.sync();

		expect(aNext.removeIds).toEqual([]);
		expect(a.current.state.progress[cardKey]).toBeDefined();
	});

	it("clears pending downloads when another device deletes the study", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({ ...a.current, incoming: [testStudy("study001")] });
		await a.sync();

		const b = makeSyncClient(server);
		expect((await b.sync()).fetchIds).toEqual(["study001"]);
		a.current = removeLocalStudy({ ...a.current, studyId: "study001" });
		await a.sync();

		const deleted = await b.sync();
		expect(deleted.removeIds).toEqual(["study001"]);
		expect(deleted.fetchIds).toEqual([]);
	});

	it("propagates explicit local study removal and resets to other devices", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({ ...a.current, incoming: [testStudy("study001")] });
		a.current = reviewLocalCard({ ...a.current, key: cardKey, result: "recalled" });
		await a.sync();
		const b = makeSyncClient(server);
		await b.sync();

		a.current = resetLocalProgress({ ...a.current, studyId: "study001", chapterId: "c1" });
		await a.sync();
		await b.sync();
		expect(b.current.state.progress[cardKey]).toBeUndefined();

		b.current = removeLocalStudy({ ...b.current, studyId: "study001" });
		await b.sync();
		await a.sync();
		expect(a.current.state.studies).toHaveLength(0);
	});
});
