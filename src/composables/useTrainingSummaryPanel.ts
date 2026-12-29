import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";
import { useI18n } from "vue-i18n";

import { trainingSummary } from "../lib/training-summary";
import type { SessionStatus, StatusMessage } from "../lib/types";

type SummaryPanelSource = {
	status: Ref<SessionStatus>;
	statusMessage: Ref<StatusMessage>;
	hasNextScheduledCard: ComputedRef<boolean>;
	upcomingReviewText: ComputedRef<string>;
	nextCard: () => void;
	practiceAnyway: () => void;
};

export function useTrainingSummaryPanel(source: SummaryPanelSource) {
	const { t } = useI18n();
	const summary = computed(() =>
		trainingSummary({
			status: source.status.value,
			hasScheduledCard: source.hasNextScheduledCard.value,
		})
	);

	return {
		reviewScheduleText: computed(() => {
			if (summary.value?.schedule !== "nextReview" || !source.upcomingReviewText.value)
				return "";

			return t("training.nextReview", { time: source.upcomingReviewText.value });
		}),
		summaryPrimaryLabel: computed(() =>
			summary.value
				? t(
						summary.value.primary === "continue"
							? "training.continue"
							: "training.reviewPosition"
					)
				: ""
		),
		summaryPrimaryAction: () => {
			if (summary.value?.primary === "practice") source.practiceAnyway();
			else source.nextCard();
		},
		statusText: computed(() => {
			if (summary.value?.schedule === "dueNow") return t("training.reviewDueNow");
			return t(source.statusMessage.value.key, source.statusMessage.value.params ?? {});
		}),
	};
}
