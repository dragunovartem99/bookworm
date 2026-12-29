import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWithTimeout } from "./timeout-fetch";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe("fetchWithTimeout", () => {
	it("aborts a hung fetch once the timeout elapses", async () => {
		vi.useFakeTimers();
		vi.stubGlobal(
			"fetch",
			vi.fn<typeof fetch>(
				(_input, init) =>
					new Promise<Response>((_resolve, reject) => {
						init?.signal?.addEventListener("abort", () =>
							reject(new DOMException("Aborted", "AbortError"))
						);
					})
			)
		);

		const pending = fetchWithTimeout("https://example.com/slow", {}, 500);
		pending.catch(() => {});
		await vi.advanceTimersByTimeAsync(600);
		await expect(pending).rejects.toThrow("Aborted");
	});

	it("clears the timer for a fast response", async () => {
		vi.useFakeTimers();
		const fetchMock = vi.fn<typeof fetch>(async () => new Response("ok", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);

		const response = await fetchWithTimeout("https://example.com/fast", {}, 500);
		expect(response.status).toBe(200);
		expect(vi.getTimerCount()).toBe(0);
	});
});
