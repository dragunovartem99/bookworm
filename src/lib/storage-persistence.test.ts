import { afterEach, describe, expect, it, vi } from "vitest";

import type { LocalBatch } from "./local-db";
import { emptyState } from "./storage";
import {
	flushLocalPersistence,
	resetPersistenceQueue,
	scheduleStatePersistence,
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
});
