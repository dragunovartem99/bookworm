// Self-clearing setTimeout handle for debounce and retry timers.
export function createTimer() {
	let handle: ReturnType<typeof setTimeout> | undefined;
	return {
		clear() {
			if (handle) clearTimeout(handle);
			handle = undefined;
		},
		set(fn: () => void, ms: number) {
			this.clear();
			handle = setTimeout(() => {
				handle = undefined;
				fn();
			}, ms);
		},
	};
}
