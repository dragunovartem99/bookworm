import { afterEach, describe, expect, it, vi } from "vitest";

import { pushServerSync } from "./sync-api";
import contract from "./sync-contract.json";
import type { SyncPush, SyncResponse } from "./sync-types";
import type { BoardColor } from "./types";

const request: SyncPush = {
	...contract.request,
	studies: contract.request.studies.map((s) => ({ ...s, color: s.color as BoardColor })),
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("sync HTTP client contract", () => {
	it("sends the exact documented SyncPush shape and accepts stats, tombstones and resets", async () => {
		const serverReply: SyncResponse = {
			seq: 5,
			epoch: "epoch-123",
			studies: request.studies.map((s) => ({ ...s })),
			progress: contract.request.progress.map((p) => ({ ...p })),
			resets: contract.request.resets.map((r) => ({ ...r })),
			stats: { ...contract.request.stats },
		};
		const calls: Array<{ url: string; method: string; body?: unknown; auth?: string }> = [];
		vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
			calls.push({
				url: String(url),
				method: init.method ?? "GET",
				body: init.body ? JSON.parse(String(init.body)) : undefined,
				auth: (init.headers as Record<string, string>)?.Authorization,
			});
			return new Response(JSON.stringify(serverReply), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			});
		});

		const pushed = await pushServerSync({
			sessionToken: "session-token",
			body: request,
		});
		expect(calls[0]?.method).toBe("POST");
		expect(calls[0]?.body).toEqual(request);
		expect(calls[0]?.auth).toBe("Bearer session-token");
		expect(pushed.epoch).toBe("epoch-123");
		expect(pushed.stats?.totalPoints).toBe(10);
		expect(pushed.progress.some((c) => c.deleted)).toBe(true);
		expect(pushed.resets).toEqual(contract.request.resets);

		await pushServerSync({
			sessionToken: "session-token",
			body: { since: 5, studies: [], progress: [], resets: [] },
		});
		expect(calls[1]?.method).toBe("POST");
		expect(calls[1]?.body).toEqual({ since: 5, studies: [], progress: [], resets: [] });
	});
});
