<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import type { useFreePlay } from "../composables/useFreePlay";
import { MAIA_ELO_MAX, MAIA_ELO_MIN } from "../lib/maia/settings";
import { toFigurines } from "../lib/notation";
import MoveText from "./MoveText.vue";

const props = defineProps<{ session: ReturnType<typeof useFreePlay> }>();
const { statusMessage, moves, elo, isSetup, begin, restart, stop } = props.session;
const { t } = useI18n();

const statusText = computed(() => t(statusMessage.value.key, statusMessage.value.params ?? {}));
const trace = computed(() => moves.value.map(toFigurines).join(" "));
</script>

<template>
	<div
		class="move-feedback free-play-mode"
		aria-live="polite"
	>
		<div class="task-copy">
			<span class="task-label">{{ t("freePlay.label") }}</span>
			<p><MoveText :text="statusText" /></p>
		</div>

		<p
			v-if="trace"
			class="free-play-moves"
		>
			{{ trace }}
		</p>

		<div class="elo-controls">
			<div class="elo-controls-head">
				<label for="maia-elo-slider">{{ t("freePlay.eloLabel") }}</label>
				<span class="elo-value">{{ elo }}</span>
			</div>
			<input
				id="maia-elo-slider"
				v-model.number="elo"
				type="range"
				class="elo-slider"
				:min="MAIA_ELO_MIN"
				:max="MAIA_ELO_MAX"
				step="50"
			/>
			<div class="elo-bounds">
				<span>{{ MAIA_ELO_MIN }}</span>
				<span>{{ MAIA_ELO_MAX }}</span>
			</div>
			<p class="elo-note">{{ t("freePlay.eloRangeNote") }}</p>
		</div>

		<div class="free-play-actions">
			<button
				v-if="isSetup"
				class="primary-button compact"
				type="button"
				@click="begin"
			>
				{{ t("freePlay.start") }}
			</button>
			<button
				v-else
				class="secondary-button compact"
				type="button"
				@click="restart"
			>
				{{ t("freePlay.restart") }}
			</button>
			<button
				class="text-button"
				type="button"
				@click="stop"
			>
				{{ t("freePlay.back") }}
			</button>
		</div>
	</div>
</template>
