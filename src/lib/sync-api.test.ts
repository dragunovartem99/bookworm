import { afterEach, describe, expect, it, vi } from "vitest";

import { createSessionWithLichess, fetchServerLichessToken, pushServerSync } from "./sync-api";
import * as timeout from "./timeout-fetch";

const body = { since: 0, studies: [], progress: [], resets: [] };
const session = {
	token: "session",
	expiresAt: 100,
	user: { id: "alice", username: "Alice" },
};

afterEach(() => vi.restoreAllMocks());

describe("sync API", () => {
	it("sends JSON requests to the configured API base", async () => {
		const request = vi
			.spyOn(timeout, "fetchWithTimeout")
			.mockResolvedValue(new Response(JSON.stringify(session), { status: 200 }));

		await expect(
			createSessionWithLichess({ lichessToken: "lichess", apiUrl: "https://api.test/" })
		).resolves.toEqual(session);

		expect(request).toHaveBeenCalledWith(
			"https://api.test/auth/lichess",
			expect.objectContaining({
				method: "POST",
				body: JSON.stringify({ accessToken: "lichess" }),
			}),
			15_000
		);
	});

	it("preserves server errors and converts 404 token lookup to empty", async () => {
		vi.spyOn(timeout, "fetchWithTimeout").mockResolvedValue(
			new Response(JSON.stringify({ error: "denied" }), { status: 401 })
		);
		await expect(pushServerSync({ sessionToken: "token", body })).rejects.toMatchObject({
			status: 401,
			message: "denied",
		});

		vi.mocked(timeout.fetchWithTimeout).mockResolvedValue(new Response("", { status: 404 }));
		await expect(fetchServerLichessToken({ sessionToken: "token" })).resolves.toBe("");
	});

	it("normalizes network failures", async () => {
		vi.spyOn(timeout, "fetchWithTimeout").mockRejectedValue(new TypeError("offline"));

		await expect(createSessionWithLichess({ lichessToken: "lichess" })).rejects.toMatchObject({
			status: 0,
		});
	});
});
