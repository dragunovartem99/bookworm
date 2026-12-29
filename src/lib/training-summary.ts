import type { SessionStatus } from "./types";

export type TrainingSummary = {
	primary: "continue" | "practice";
	schedule: "dueNow" | "nextReview";
};

// Single source of truth for the end-of-line / caught-up summary card. Derived
// only from session status and scheduled queue availability so a page reload
// renders the exact same text, hint and primary button.
export function trainingSummary({
	status,
	hasScheduledCard,
}: {
	status: SessionStatus;
	hasScheduledCard: boolean;
}): TrainingSummary | undefined {
	if (status !== "complete" && status !== "caughtUp") return undefined;

	return hasScheduledCard
		? { primary: "continue", schedule: "dueNow" }
		: { primary: "practice", schedule: "nextReview" };
}
