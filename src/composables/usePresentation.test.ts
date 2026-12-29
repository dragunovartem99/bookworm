import { describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { localDayKey } from "../lib/gamification";
import { emptyState } from "../lib/storage";
import type { SessionStatus } from "../lib/types";
import { useGamification } from "./useGamification";
import { useTrainingSummaryPanel } from "./useTrainingSummaryPanel";

const { locale } = vi.hoisted(() => ({ locale: { value: "en" } }));
vi.mock("vue-i18n", () => ({
	useI18n: () => ({
		locale,
		t: (key: string, params?: Record<string, string | number>) =>
			params?.time ? `${key}:${params.time}` : key,
	}),
}));

describe("training summary presentation", () => {
	it("switches continue and practice actions from queue state", () => {
		const status = ref<SessionStatus>("caughtUp");
		const hasNext = ref(true);
		const nextCard = vi.fn<() => void>();
		const practiceAnyway = vi.fn<() => void>();
		const panel = useTrainingSummaryPanel({
			status,
			statusMessage: ref({ key: "training.prompt.noReviewsDue" }),
			hasNextScheduledCard: computed(() => hasNext.value),
			upcomingReviewText: computed(() => "tomorrow"),
			nextCard,
			practiceAnyway,
		});

		panel.summaryPrimaryAction();
		expect(nextCard).toHaveBeenCalledOnce();
		expect(panel.statusText.value).toBe("training.reviewDueNow");

		hasNext.value = false;
		panel.summaryPrimaryAction();
		expect(practiceAnyway).toHaveBeenCalledOnce();
		expect(panel.reviewScheduleText.value).toContain("tomorrow");

		status.value = "ready";
		expect(panel.summaryPrimaryLabel.value).toBe("");
		expect(panel.reviewScheduleText.value).toBe("");
	});
});

describe("gamification presentation", () => {
	it("derives stats, streak tone and localized points", () => {
		locale.value = "en";
		const state = ref(emptyState());
		const presentation = useGamification(state);
		expect(presentation.userStats.value.totalPoints).toBe(0);
		expect(presentation.streakState.value).toBe("none");

		state.value = {
			...state.value,
			stats: {
				totalPoints: 12345,
				streakDays: 3,
				lastDay: localDayKey(new Date()),
				updatedAt: 1,
			},
		};

		expect(presentation.formattedPoints.value).toBe("12,345");
		expect(presentation.streakState.value).toBe("active");
		expect(presentation.gamificationTitle.value).toBe("panel.gamificationHint");
	});
});
