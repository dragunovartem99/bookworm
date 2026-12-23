// Cache Storage keeps the 23 MB model until the browser evicts it, unlike the HTTP cache which
// may drop it in minutes. Keyed by URL, so a model change should ship under a new name.
export async function downloadModel({
	url,
	storage = globalThis.caches,
	fetcher = globalThis.fetch,
}: {
	url: string;
	storage?: CacheStorage;
	fetcher?: typeof fetch;
}): Promise<Uint8Array> {
	const cache = await storage?.open("maia").catch(() => undefined);
	const kept = await cache?.match(url).catch(() => undefined);
	if (kept) return new Uint8Array(await kept.arrayBuffer());

	const response = await fetcher(url);
	if (!response.ok) throw new Error(`Maia model download failed: ${response.status}`);

	await cache?.put(url, response.clone()).catch(() => undefined);
	return new Uint8Array(await response.arrayBuffer());
}
