import { afterEach, describe, expect, it, vi } from "vitest";

import { consumePickerIntent, markPickerIntent } from "./picker-intent";

afterEach(() => vi.unstubAllGlobals());

describe("picker intent", () => {
	it("consumes the OAuth intent once and tolerates unavailable storage", () => {
		const values = new Map<string, string>();
		vi.stubGlobal("sessionStorage", {
			getItem: (key: string) => values.get(key) ?? null,
			setItem: (key: string, value: string) => void values.set(key, value),
			removeItem: (key: string) => void values.delete(key),
		});

		markPickerIntent();
		expect(consumePickerIntent()).toBe(true);
		expect(consumePickerIntent()).toBe(false);

		vi.stubGlobal("sessionStorage", {
			getItem: () => {
				throw new Error("unavailable");
			},
			setItem: () => {
				throw new Error("unavailable");
			},
			removeItem: () => {
				throw new Error("unavailable");
			},
		});
		expect(() => markPickerIntent()).not.toThrow();
		expect(consumePickerIntent()).toBe(false);
	});
});
