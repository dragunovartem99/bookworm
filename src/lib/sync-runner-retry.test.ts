import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSyncRunner } from "./sync-runner";
import type { SyncRoundResult, SyncStatus } from "./sync-types";

function setup(runRound: () => Promise<SyncRoundResult>) {
	const state = { status: "synced" as SyncStatus, error: "", syncedAt: 0 };
	const runner = createSyncRunner({
		getIdentity: () => ({ userId: "alice", sessionToken: "token" }),
		runRound,
		onStatus: (value) => (state.status = value),
		onError: (value) => (state.error = value),
		onSynced: (value) => (state.syncedAt = value),
		now: () => 123,
	});
	return { state, runner };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("sync runner retries", () => {
	it("backs off failures exponentially and recovers on success", async () => {
		const runRound = vi
			.fn<() => Promise<SyncRoundResult>>()
			.mockResolvedValueOnce({ ok: false, hasMore: false, error: "first" })
			.mockResolvedValueOnce({ ok: false, hasMore: false, error: "second" })
			.mockResolvedValue({ ok: true, hasMore: false });
		const { state, runner } = setup(runRound);

		await runner.syncNow();
		expect(state.status).toBe("offline");
		expect(state.error).toBe("first");

		await vi.advanceTimersByTimeAsync(5_000);
		expect(runRound).toHaveBeenCalledTimes(2);
		expect(state.error).toBe("second");

		await vi.advanceTimersByTimeAsync(9_999);
		expect(runRound).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(1);

		expect(runRound).toHaveBeenCalledTimes(3);
		expect(state).toEqual({ status: "synced", error: "", syncedAt: 123 });
		expect(vi.getTimerCount()).toBe(0);
	});

	it("honors delayed-download wakeups with a one-second minimum", async () => {
		const runRound = vi
			.fn<() => Promise<SyncRoundResult>>()
			.mockResolvedValueOnce({ ok: true, hasMore: false, retryAfterMs: 1 })
			.mockResolvedValue({ ok: true, hasMore: false });
		const { runner } = setup(runRound);

		await runner.syncNow();
		await vi.advanceTimersByTimeAsync(999);
		expect(runRound).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);

		expect(runRound).toHaveBeenCalledTimes(2);
	});
});
