import { describe, expect, it } from "vitest";

import { emptyState, parseOutbox, parseState } from "./storage";

describe("storage parsing", () => {
	it("accepts version 4 state and rejects legacy or malformed versions", () => {
		const state = emptyState();
		expect(parseState(JSON.stringify(state))).toEqual(state);
		expect(() =>
			parseState(
				JSON.stringify({
					version: 3,
					studies: [],
					progress: {},
					preferences: { color: "white" },
				})
			)
		).toThrow("This is not valid Bookworm data");
		expect(() => parseState("{}")).toThrow("This is not valid Bookworm data");
	});

	it("parses a valid outbox and ignores malformed ones", () => {
		expect(parseOutbox({ studies: {}, cards: {} })).toEqual({ studies: {}, cards: {} });
		expect(parseOutbox(null)).toBeUndefined();
		expect(parseOutbox({ studies: 1 })).toBeUndefined();
	});
});
