import { describe, expect, it, vi } from "vitest";

import { createSyncRunner } from "./sync-runner";
import type { SyncRoundResult, SyncStatus } from "./sync-types";

const success: SyncRoundResult = { ok: true, hasMore: false };

function deferred() {
	let resolve!: (result: SyncRoundResult) => void;
	const promise = new Promise<SyncRoundResult>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

function setup(runRound: () => Promise<SyncRoundResult>) {
	const identity = { userId: "alice" as string | null, sessionToken: "token" };
	const state = { status: "synced" as SyncStatus, error: "", syncedAt: 0 };
	const runner = createSyncRunner({
		getIdentity: () => ({ ...identity }),
		runRound,
		onStatus: (value) => (state.status = value),
		onError: (value) => (state.error = value),
		onSynced: (value) => (state.syncedAt = value),
		now: () => 123,
	});
	return { identity, state, runner };
}

describe("sync runner races", () => {
	it("runs one additional round when sync is requested in flight", async () => {
		const first = deferred();
		const runRound = vi
			.fn<() => Promise<SyncRoundResult>>()
			.mockReturnValueOnce(first.promise)
			.mockResolvedValue(success);
		const { runner } = setup(runRound);

		const running = runner.syncNow();
		const duplicate = runner.syncNow();
		first.resolve(success);
		await running;

		expect(duplicate).toBe(running);
		expect(runRound).toHaveBeenCalledTimes(2);
	});

	it("treats an old-account failure as a switch and drains the new account", async () => {
		const first = deferred();
		const runRound = vi
			.fn<() => Promise<SyncRoundResult>>()
			.mockReturnValueOnce(first.promise)
			.mockResolvedValue(success);
		const { identity, state, runner } = setup(runRound);
		const running = runner.syncNow();

		identity.userId = "bob";
		identity.sessionToken = "bob-token";
		first.resolve({ ok: false, hasMore: false, error: "stale failure" });
		await running;

		expect(runRound).toHaveBeenCalledTimes(2);
		expect(state).toEqual({ status: "synced", error: "", syncedAt: 123 });
	});
});
