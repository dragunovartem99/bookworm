import { afterEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";

import type { LocalBatch } from "./local-db";
import { emptyState } from "./storage";
import {
	flushLocalPersistence,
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

		scheduleStatePersistence("user:alice", "alice", emptyState());
		await expect(flushLocalPersistence()).rejects.toThrow("transient IDB failure");
		scheduleStatePersistence("user:bob", "bob", emptyState());
		await flushLocalPersistence();

		expect(calls).toHaveLength(1);
		expect(calls[0]?.putStates?.map((r) => r.key).toSorted()).toEqual([
			"user:alice",
			"user:bob",
		]);
	});

	it("strips Vue reactivity proxies from sync mirrors before IndexedDB put", async () => {
		const batches: unknown[] = [];
		setPersistenceWriter(async (batch) => {
			// Native IndexedDB uses structured clone, which throws DataCloneError on Proxy.
			batches.push(structuredClone(batch));
		});
		const user = reactive({ id: "alice", username: "Alice" });
		const mirror = reactive({ cursor: 9, syncedProgress: {}, syncedStudies: {} });
		scheduleSyncPersistence("alice", {
			version: 2,
			user,
			sessionToken: "session-token",
			sessionExpiresAt: 4_000_000,
			...mirror,
		});
		await flushLocalPersistence();
		expect(batches).toHaveLength(1);
		expect(structuredClone(batches[0])).toEqual(batches[0]);
	});
});
