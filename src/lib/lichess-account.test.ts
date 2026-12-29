import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchOwnerStudies, runTaskPool } from "./lichess-account";
import * as timeout from "./timeout-fetch";

afterEach(() => vi.restoreAllMocks());

describe("Lichess account helpers", () => {
	it("parses NDJSON tolerantly and sorts studies by update time", async () => {
		vi.spyOn(timeout, "fetchWithTimeout").mockResolvedValue(
			new Response(
				[
					JSON.stringify({ id: "study001", name: "Old", createdAt: 1, updatedAt: 1 }),
					"not-json",
					JSON.stringify({ id: "invalid" }),
					JSON.stringify({ id: "study002", updatedAt: 2 }),
				].join("\n"),
				{ status: 200 }
			)
		);

		const studies = await fetchOwnerStudies({ username: "A User", accessToken: "token" });

		expect(studies).toEqual([
			{ id: "study002", title: "study002", createdAt: 0, updatedAt: 2 },
			{ id: "study001", title: "Old", createdAt: 1, updatedAt: 1 },
		]);
		expect(timeout.fetchWithTimeout).toHaveBeenCalledWith(
			"https://lichess.org/api/study/by/A%20User",
			expect.objectContaining({ cache: "no-store" }),
			15_000
		);
	});

	it("rejects study-list HTTP failures", async () => {
		vi.spyOn(timeout, "fetchWithTimeout").mockResolvedValue(new Response("", { status: 403 }));

		await expect(fetchOwnerStudies({ username: "Alice", accessToken: "bad" })).rejects.toThrow(
			"Lichess authorization expired. Connect Lichess again to list private studies."
		);
	});

	it("continues the task pool after individual failures", async () => {
		const onError = vi.fn<(item: string) => void>();
		const run = vi
			.fn<(item: string) => Promise<void>>()
			.mockRejectedValueOnce(new Error("failed"))
			.mockResolvedValue();

		await runTaskPool({ items: ["first", "second", "third"], run, onError });

		expect(run).toHaveBeenCalledTimes(3);
		expect(onError).toHaveBeenCalledExactlyOnceWith("first");
	});
});
