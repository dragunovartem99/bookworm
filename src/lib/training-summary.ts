import type { SessionStatus } from "./types";

export type TrainingSummary = {
	primary: "continue" | "practice";
	schedule: "dueNow" | "nextReview";
};

// Derived from caughtUp status and scheduled queue availability so reloads
// render the exact same text and primary button.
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
