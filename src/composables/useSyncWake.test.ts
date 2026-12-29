import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

import { useSyncWake } from "./useSyncWake";

afterEach(() => vi.unstubAllGlobals());

describe("sync wakeups", () => {
	it("wakes for visible tabs and online events only while signed in", () => {
		vi.stubGlobal("window", new EventTarget());
		vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
		const signedIn = ref(true);
		const onWake = vi.fn<() => void>();
		const scope = effectScope();
		scope.run(() => useSyncWake(signedIn, onWake));

		document.dispatchEvent(new Event("visibilitychange"));
		window.dispatchEvent(new Event("online"));
		signedIn.value = false;
		window.dispatchEvent(new Event("online"));
		expect(onWake).toHaveBeenCalledTimes(2);

		signedIn.value = true;
		scope.stop();
		window.dispatchEvent(new Event("online"));
		expect(onWake).toHaveBeenCalledTimes(2);
	});
});
