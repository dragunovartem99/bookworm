import { describe, expect, it } from "vitest";

import { mergeGuestSnapshot } from "./merge-guest";
import { emptyOutbox } from "./outbox";
import { emptyState } from "./storage";
import type { Study } from "./types";

const study = (id: string): Study => ({
	id,
	url: "",
	title: id,
	importedAt: "2026-12-01T00:00:00.000Z",
	chapters: [],
});

describe("mergeGuestSnapshot", () => {
	it("merges guest studies and newer guest cards into account and queues them in outbox", () => {
		const older = {
			due: "2027-01-01",
			interval: 1,
			reviews: 1,
			lapses: 0,
			lastReviewed: "2026-12-01T00:00:00Z",
		};
		const newer = { ...older, reviews: 4, lastReviewed: "2026-12-25T00:00:00Z" };
		const merged = mergeGuestSnapshot({
			guest: {
				state: {
					...emptyState(),
					studies: [study("guest-st")],
					progress: { "guest-st:c:white:e2e4": newer, "acc-st:c:white:e2e4": older },
				},
			},
			account: {
				state: {
					...emptyState(),
					studies: [study("acc-st")],
					progress: {
						"acc-st:c:white:e2e4": { ...older, lastReviewed: "2026-12-20T00:00:00Z" },
					},
				},
				outbox: emptyOutbox(),
			},
		});

		expect(merged.state.studies.map((s) => s.id).toSorted()).toEqual(["acc-st", "guest-st"]);
		expect(merged.state.progress["acc-st:c:white:e2e4"]?.lastReviewed).toBe(
			"2026-12-20T00:00:00Z"
		);
		expect(merged.outbox.studies["guest-st"]?.value.deleted).toBe(false);
		expect(merged.outbox.cards["guest-st:c:white:e2e4"]?.value.deleted).toBe(false);
	});
});
