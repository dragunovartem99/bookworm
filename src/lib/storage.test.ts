import { describe, expect, it } from "vitest";

import { emptyOutbox, putOutboxCard } from "./outbox";
import { emptyState, parseOutbox, parseState } from "./storage";

describe("storage parsing", () => {
	it("accepts valid state across version bumps and preserves extra fields", () => {
		const state = emptyState();
		expect(parseState(JSON.stringify(state))).toEqual(state);

		const future = {
			...state,
			version: 99,
			futureField: { hello: "world" },
			studies: [],
		};
		expect(parseState(JSON.stringify(future))).toMatchObject({
			version: 4,
			futureField: { hello: "world" },
		});

		expect(() => parseState("{}")).toThrow("This is not valid Bookworm data");
		expect(() =>
			parseState(JSON.stringify({ ...state, preferences: { color: "green" } }))
		).toThrow("This is not valid Bookworm data");
	});

	it("parses versioned outboxes and safely normalizes malformed input to empty", () => {
		expect(parseOutbox({ version: 1, studies: {}, cards: {} })).toEqual(emptyOutbox());
		expect(parseOutbox(null)).toEqual(emptyOutbox());
		expect(parseOutbox({ studies: 1 })).toEqual(emptyOutbox());
	});

	it("preserves stored outbox revisions and ignores legacy bare entries", () => {
		const card = {
			cardKey: "abcdefgh:c1:white:e2e4",
			dueAt: 100,
			interval: 1,
			reviews: 2,
			lapses: 0,
			reviewedAt: 40,
			deleted: false,
		};
		const seeded = putOutboxCard({ outbox: emptyOutbox(), entry: card });
		const parsed = parseOutbox({
			...seeded,
			studies: {
				abcdefgh: {
					studyId: "abcdefgh",
					title: "Bare legacy entry must not load",
					deleted: false,
					updatedAt: 50,
				},
			},
		});

		expect(parsed.version).toBe(1);
		expect(parsed.studies).toEqual({});
		expect(parsed.cards[card.cardKey]).toEqual({
			rev: seeded.cards[card.cardKey]?.rev,
			value: card,
		});
		expect(parsed.rev).toBeGreaterThanOrEqual(parsed.cards[card.cardKey]!.rev);
	});
});
