import { computed } from "vue";
import type { Ref } from "vue";
import { useI18n } from "vue-i18n";

import { emptyUserStats, streakTone } from "../lib/gamification";
import type { PersistedState } from "../lib/types";

export function useGamification(state: Ref<PersistedState>) {
	const { t, locale } = useI18n();
	const userStats = computed(() => state.value.stats ?? emptyUserStats());

	return {
		userStats,
		streakState: computed(() => streakTone({ stats: userStats.value })),
		formattedPoints: computed(() =>
			new Intl.NumberFormat(locale.value === "ru" ? "ru-RU" : "en-US").format(
				userStats.value.totalPoints
			)
		),
		gamificationTitle: computed(() => t("panel.gamificationHint")),
	};
}
