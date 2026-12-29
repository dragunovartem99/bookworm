const RELOAD_GUARD_KEY = "bookworm:preload-reload-at";
const MIN_RELOAD_INTERVAL_MS = 30_000;

export type PreloadRecoveryDeps = {
	target: EventTarget;
	storage: Pick<Storage, "getItem" | "setItem">;
	reload: () => void;
	now?: () => number;
};

// GitHub Pages serves index.html from a short-lived cache after deploys. An older
// cached HTML can point at a deleted hashed chunk: reload once to fetch fresh HTML
// instead of leaving a broken lazy route, with a guard against reload loops.
export function installPreloadRecovery({
	target,
	storage,
	reload,
	now = () => Date.now(),
}: PreloadRecoveryDeps): () => void {
	const onError = (event: Event) => {
		const timestamp = now();
		try {
			const last = Number(storage.getItem(RELOAD_GUARD_KEY) ?? 0);
			if (last > 0 && timestamp - last < MIN_RELOAD_INTERVAL_MS) return;
			event.preventDefault();
			storage.setItem(RELOAD_GUARD_KEY, String(timestamp));
		} catch {
			event.preventDefault();
		}
		reload();
	};

	target.addEventListener("vite:preloadError", onError);
	return () => target.removeEventListener("vite:preloadError", onError);
}
