<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { useGamification } from "../composables/useGamification";
import type { QueueStats } from "../lib/queue";
import type { PersistedState } from "../lib/types";
import Icon from "./Icon.vue";

const { stats, sessionReviews, state } = defineProps<{
	stats: QueueStats;
	sessionReviews: number;
	state: PersistedState;
}>();

const { t } = useI18n();
const { userStats, streakState, formattedPoints, gamificationTitle } = useGamification(
	computed(() => state)
);
</script>

<template>
	<section class="queue-section">
		<div class="section-heading">
			<h2>{{ t("panel.reviewProgress") }}</h2>
			<span>{{ t("panel.recalled", { percent: stats.recalledPercent }) }}</span>
		</div>
		<div
			class="memory-track"
			:title="t('panel.memoryTrackHint')"
		>
			<span
				class="memory-track-recalled"
				:style="{ width: `${stats.recalledPercent}%` }"
			/>
			<span
				v-if="stats.dueReview > 0"
				class="memory-track-due"
				:style="{
					width: `${stats.dueReviewPercent}%`,
					left: `${Math.max(0, stats.recalledPercent - stats.dueReviewPercent)}%`,
				}"
			/>
		</div>
		<div class="queue-stats">
			<div><strong>{{ stats.new }}</strong><span>{{ t("panel.new") }}</span></div>
			<div><strong>{{ stats.learning }}</strong><span>{{ t("panel.learning") }}</span></div>
			<div :class="{ 'due-review-active': stats.dueReview > 0 }">
				<strong>{{ stats.dueReview }}</strong><span>{{ t("panel.dueReview") }}</span>
			</div>
		</div>
		<div
			class="gam-row"
			:title="gamificationTitle"
		>
			<div :class="['gam-tile streak', streakState]">
				<Icon
					name="flame"
					:size="14"
				/>
				<span class="gam-text">
					<strong>{{ userStats.streakDays }}</strong>
					<span>{{ t("panel.streakUnit") }}</span>
				</span>
			</div>
			<div class="gam-tile points">
				<Icon
					name="star"
					:size="14"
				/>
				<span class="gam-text">
					<strong>{{ formattedPoints }}</strong>
					<span>{{ t("panel.pointsUnit") }}</span>
				</span>
			</div>
		</div>
		<p class="session-count">
			{{ t("panel.sessionCount", { count: sessionReviews }) }}
		</p>
	</section>
</template>
