import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchLichessUsername } from "./lichess-profile";

afterEach(() => vi.unstubAllGlobals());

describe("Lichess profile", () => {
	it("reads the account username and rejects HTTP failures", async () => {
		const fetcher = vi.fn<typeof fetch>(() =>
			Promise.resolve(new Response(JSON.stringify({ username: "Alice" }), { status: 200 }))
		);
		vi.stubGlobal("fetch", fetcher);

		await expect(fetchLichessUsername({ accessToken: "token" })).resolves.toBe("Alice");
		expect(fetcher).toHaveBeenCalledWith(
			"https://lichess.org/api/account",
			expect.objectContaining({ cache: "no-store" })
		);

		fetcher.mockResolvedValue(new Response("", { status: 403 }));
		await expect(fetchLichessUsername({ accessToken: "bad" })).rejects.toThrow(
			"Lichess account HTTP 403"
		);
	});
});
