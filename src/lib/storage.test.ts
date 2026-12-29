import { describe, expect, it } from "vitest";

import { emptyOutbox } from "./outbox";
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

	it("parses versioned outboxes and safely normalizes malformed input to empty", () => {
		expect(parseOutbox({ version: 1, studies: {}, cards: {} })).toEqual(emptyOutbox());
		expect(parseOutbox(null)).toEqual(emptyOutbox());
		expect(parseOutbox({ studies: 1 })).toEqual(emptyOutbox());
	});

	it("normalizes bare pre-revision outbox entries and preserves reset watermarks", () => {
		const parsed = parseOutbox({
			studies: {
				abcdefgh: {
					studyId: "abcdefgh",
					title: "Sicilian",
					color: "white",
					chapterId: "",
					deleted: false,
					updatedAt: 50,
				},
			},
			cards: {
				"abcdefgh:c1:white:e2e4": {
					cardKey: "abcdefgh:c1:white:e2e4",
					dueAt: 100,
					interval: 1,
					reviews: 2,
					lapses: 0,
					reviewedAt: 40,
					deleted: false,
				},
			},
			resets: { "abcdefgh:c1:": 60 },
		});

		expect(parsed.version).toBe(1);
		expect(parsed.studies.abcdefgh?.value).toEqual({
			studyId: "abcdefgh",
			title: "Sicilian",
			color: "white",
			deleted: false,
			updatedAt: 50,
		});
		expect(parsed.cards["abcdefgh:c1:white:e2e4"]?.value.reviews).toBe(2);
		expect(parsed.resets["abcdefgh:c1:"]?.value).toEqual({
			prefix: "abcdefgh:c1:",
			resetAt: 60,
		});
		expect(
			new Set([
				parsed.studies.abcdefgh?.rev,
				parsed.cards["abcdefgh:c1:white:e2e4"]?.rev,
				parsed.resets["abcdefgh:c1:"]?.rev,
			]).size
		).toBe(3);
	});
});
