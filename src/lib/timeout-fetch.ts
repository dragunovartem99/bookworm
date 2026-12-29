// fetch with an upper bound on how long a request may hang. A hung request
// otherwise leaves sync/import busy flags stuck on for the whole tab lifetime.
export async function fetchWithTimeout(
	url: string,
	init: RequestInit,
	timeoutMs: number
): Promise<Response> {
	const controller = new AbortController();
	const onCallerAbort = () => controller.abort();
	if (init.signal?.aborted) controller.abort();
	else init.signal?.addEventListener("abort", onCallerAbort, { once: true });

	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		return await fetch(url, { ...init, signal: controller.signal });
	} finally {
		clearTimeout(timer);
		init.signal?.removeEventListener("abort", onCallerAbort);
	}
}
