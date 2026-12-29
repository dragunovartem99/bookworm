import { computed } from "vue";
import type { Ref } from "vue";
import { useI18n } from "vue-i18n";

import { emptyUserStats, streakTone } from "../lib/gamification";
import type { PersistedState } from "../lib/types";

export function useGamification(state: Ref<PersistedState>) {
	const { t } = useI18n();
	const userStats = computed(() => state.value.stats ?? emptyUserStats());
	const tone = computed(() => streakTone({ stats: userStats.value }));

	return {
		userStats,
		streakClass: computed(() => `gamification-line ${tone.value}`),
		gamificationTitle: computed(() => t("panel.gamificationHint")),
	};
}
