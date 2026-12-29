import { afterEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";

import type { LocalBatch } from "./local-db";
import { emptyOutbox } from "./outbox";
import { emptyState } from "./storage";
import {
	flushLocalPersistence,
	protectStateKey,
	resetPersistenceQueue,
	scheduleStatePersistence,
	scheduleSyncPersistence,
	setPersistenceWriter,
} from "./storage-persistence";

afterEach(() => {
	resetPersistenceQueue();
	vi.restoreAllMocks();
});

describe("storage persistence queue", () => {
	it("recovers from a failed write, retries restored pending data and batches writes atomically", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		const calls: LocalBatch[] = [];
		let failNext = true;
		setPersistenceWriter(async (batch) => {
			if (failNext) {
				failNext = false;
				throw new Error("transient IDB failure");
			}
			calls.push(batch);
		});

		scheduleStatePersistence("user:alice", "alice", emptyState(), emptyOutbox());
		await expect(flushLocalPersistence()).rejects.toThrow("transient IDB failure");
		scheduleStatePersistence("user:bob", "bob", emptyState(), emptyOutbox());
		await flushLocalPersistence();

		expect(calls).toHaveLength(1);
		expect(calls[0]?.putStates?.map((r) => r.key).toSorted()).toEqual([
			"user:alice",
			"user:bob",
		]);
	});

	it("strips Vue proxies and never overwrites protected corrupted records", async () => {
		const batches: LocalBatch[] = [];
		setPersistenceWriter(async (batch) => {
			structuredClone(batch);
			batches.push(batch);
		});
		protectStateKey("user:broken");
		scheduleStatePersistence("user:broken", "broken", emptyState(), emptyOutbox());
		scheduleStatePersistence("user:ok", "ok", emptyState(), emptyOutbox());
		const user = reactive({ id: "alice", username: "Alice" });
		scheduleSyncPersistence("alice", {
			version: 3,
			user,
			sessionToken: "session-token",
			sessionExpiresAt: 4_000_000,
			cursor: 9,
		});
		await flushLocalPersistence();

		expect(batches).toHaveLength(1);
		expect(batches[0]?.putStates?.map((r) => r.key)).toEqual(["user:ok"]);
		expect(batches[0]?.putSyncs?.[0]?.cursor).toBe(9);
	});
});
