import { describe, expect, it } from "vitest";

import { reviewLocalCard, resetLocalProgress } from "./local-edits";
import { makeSyncClient } from "./sync-test-client";
import { createSyncTestServer } from "./sync-test-server";

const seedKey = "seed:k:white:e2e4";
const localKey = "local:c1:white:d2d4";

describe("outbox sync engine: concurrency and resilience", () => {
	it("preserves local reviews made while a sync request is in flight", async () => {
		const server = createSyncTestServer();
		const seed = makeSyncClient(server);
		seed.current = reviewLocalCard({ ...seed.current, key: seedKey, result: "recalled" });
		await seed.sync();

		let mutated = false;
		const local = makeSyncClient(server, undefined, (next) => async (opts) => {
			const res = await next(opts);
			if (!mutated) {
				mutated = true;
				local.current = reviewLocalCard({
					...local.current,
					key: localKey,
					result: "recalled",
					now: new Date("2026-12-30T10:00:00.000Z"),
				});
			}
			return res;
		});
		await local.sync();

		expect(local.current.state.progress[localKey]).toBeDefined();
		expect(local.current.state.progress[seedKey]).toBeDefined();
		expect(Object.keys(local.current.outbox.cards)).toHaveLength(0);
		const other = makeSyncClient(server);
		await other.sync();
		expect(other.current.state.progress[localKey]).toBeDefined();
	});

	it("preserves local card resets made while a sync request is in flight", async () => {
		const server = createSyncTestServer();
		const seed = makeSyncClient(server);
		seed.current = reviewLocalCard({
			...seed.current,
			key: seedKey,
			result: "recalled",
			now: new Date("2026-12-31T09:00:00.000Z"),
		});
		await seed.sync();

		let mutated = false;
		const local = makeSyncClient(server, undefined, (next) => async (opts) => {
			const res = await next(opts);
			if (!mutated) {
				mutated = true;
				local.current = resetLocalProgress({
					...local.current,
					studyId: "seed",
					now: Date.parse("2026-12-31T10:00:00.000Z"),
				});
			}
			return res;
		});
		await local.sync();

		expect(local.current.state.progress[seedKey]).toBeUndefined();
		const verify = makeSyncClient(server);
		await verify.sync();
		expect(verify.current.state.progress[seedKey]).toBeUndefined();
	});

	it("re-seeds a fresh server database on epoch change without wiping local progress", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = reviewLocalCard({ ...a.current, key: "a:c:white:e2e4", result: "recalled" });
		await a.sync();
		expect(Object.keys(a.current.outbox.cards)).toHaveLength(0);

		server.resetDatabase();
		await a.sync();
		expect(a.current.state.progress["a:c:white:e2e4"]).toBeDefined();

		const fresh = makeSyncClient(server);
		await fresh.sync();
		expect(fresh.current.state.progress["a:c:white:e2e4"]).toBeDefined();
	});
});
