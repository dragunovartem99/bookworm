import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { useStudy } from "./useStudy";

afterEach(() => {
	resetUserStorageForTests();
	vi.unstubAllGlobals();
});

describe("study library composition", () => {
	it("starts with an empty library and owns import dialog state", async () => {
		vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { search: "" } }));
		vi.stubGlobal("document", new EventTarget());
		vi.stubGlobal("sessionStorage", {
			getItem: () => null,
			setItem: () => {},
			removeItem: () => {},
		});
		resetUserStorageForTests();
		const scope = effectScope();
		const library = scope.run(() => useStudy())!;

		expect(library.studies.value).toEqual([]);
		library.openImport();
		await nextTick();
		expect(library.showImport.value).toBe(true);

		library.error.value = "failed";
		library.closeImport();
		expect(library.showImport.value).toBe(false);
		expect(library.error.value).toBe("");
		scope.stop();
	});
});
