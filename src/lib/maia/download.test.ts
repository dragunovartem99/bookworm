import { describe, expect, it, vi } from "vitest";

import { downloadModel } from "./download";

function cacheWith(response?: Response) {
	return {
		match: vi.fn<() => Promise<Response | undefined>>(() => Promise.resolve(response)),
		put: vi.fn<() => Promise<void>>(() => Promise.resolve()),
	};
}

describe("Maia model download", () => {
	it("uses Cache Storage before fetching", async () => {
		const cache = cacheWith(new Response(Uint8Array.of(1, 2), { status: 200 }));
		const storage = {
			open: vi.fn<() => Promise<Cache>>(() => Promise.resolve(cache as unknown as Cache)),
		} as unknown as CacheStorage;
		const fetcher = vi.fn<typeof fetch>();

		const result = await downloadModel({ url: "model", storage, fetcher });

		expect(result).toEqual(Uint8Array.of(1, 2));
		expect(fetcher).not.toHaveBeenCalled();
	});

	it("stores successful downloads and rejects HTTP failures", async () => {
		const cache = cacheWith();
		const storage = {
			open: vi.fn<() => Promise<Cache>>(() => Promise.resolve(cache as unknown as Cache)),
		} as unknown as CacheStorage;
		const fetcher = vi.fn<typeof fetch>(() =>
			Promise.resolve(new Response(Uint8Array.of(3, 4), { status: 200 }))
		);

		await expect(downloadModel({ url: "model", storage, fetcher })).resolves.toEqual(
			Uint8Array.of(3, 4)
		);
		expect(cache.put).toHaveBeenCalledOnce();

		fetcher.mockResolvedValue(new Response("", { status: 503 }));
		await expect(downloadModel({ url: "model", storage, fetcher })).rejects.toThrow(
			"Maia model download failed: 503"
		);
	});
});
