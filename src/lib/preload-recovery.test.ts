import { describe, expect, it, vi } from "vitest";

import { installPreloadRecovery } from "./preload-recovery";

describe("installPreloadRecovery", () => {
	it("reloads once on missing hashed chunks and guards against reload loops", () => {
		const target = new EventTarget();
		const values = new Map<string, string>();
		let currentTime = 1_000_000;
		const reload = vi.fn<() => void>();
		const dispose = installPreloadRecovery({
			target,
			storage: {
				getItem: (k) => values.get(k) ?? null,
				setItem: (k, v) => void values.set(k, v),
			},
			reload,
			now: () => currentTime,
		});

		const first = new Event("vite:preloadError", { cancelable: true });
		target.dispatchEvent(first);
		expect(first.defaultPrevented).toBe(true);
		expect(reload).toHaveBeenCalledTimes(1);

		currentTime += 5_000;
		target.dispatchEvent(new Event("vite:preloadError", { cancelable: true }));
		expect(reload).toHaveBeenCalledTimes(1);

		currentTime += 31_000;
		target.dispatchEvent(new Event("vite:preloadError", { cancelable: true }));
		expect(reload).toHaveBeenCalledTimes(2);

		dispose();
	});
});
