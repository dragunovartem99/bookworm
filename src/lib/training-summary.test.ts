import { describe, expect, it } from "vitest";

import { trainingSummary } from "./training-summary";
import type { SessionStatus } from "./types";

const nonSummaryStatuses: SessionStatus[] = ["learn", "ready", "wrong", "empty"];

describe("trainingSummary", () => {
	it.each(nonSummaryStatuses)("returns nothing for %s", (status) => {
		expect(trainingSummary({ status, hasScheduledCard: true })).toBeUndefined();
		expect(trainingSummary({ status, hasScheduledCard: false })).toBeUndefined();
	});

	it("offers continuing scheduled work when cards are available", () => {
		expect(trainingSummary({ status: "caughtUp", hasScheduledCard: true })).toEqual({
			primary: "continue",
			schedule: "dueNow",
		});
	});

	it("offers extra practice and next review schedule when nothing is due", () => {
		expect(trainingSummary({ status: "caughtUp", hasScheduledCard: false })).toEqual({
			primary: "practice",
			schedule: "nextReview",
		});
	});
});
