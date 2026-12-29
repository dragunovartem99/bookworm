<script setup lang="ts">
import { computed, onScopeDispose, ref } from "vue";
import { useI18n } from "vue-i18n";

import type { useFreePlay } from "../composables/useFreePlay";
import { fullBranchPgn } from "../lib/branch-pgn";
import { lichessPgnAnalysisUrl } from "../lib/lichess-analysis";
import { MAIA_ELO_MAX, MAIA_ELO_MIN } from "../lib/maia/settings";
import type { BoardColor, Chapter } from "../lib/types";
import Icon from "./Icon.vue";
import MoveText from "./MoveText.vue";

const props = defineProps<{
	session: ReturnType<typeof useFreePlay>;
	chapter?: Chapter;
	orientation: BoardColor;
}>();
const { statusMessage, startFen, moves, elo, isSetup, begin, restart, stop } = props.session;
const { t } = useI18n();

const statusText = computed(() => t(statusMessage.value.key, statusMessage.value.params ?? {}));
const fullPgn = computed(() =>
	fullBranchPgn({
		chapterFen: props.chapter?.fen ?? "",
		chapterMoves: props.chapter?.moves ?? [],
		startFen: startFen.value,
		playMoves: moves.value,
	})
);
const pgnAnalysisUrl = computed(() =>
	lichessPgnAnalysisUrl({ pgn: fullPgn.value, orientation: props.orientation })
);
const eloNote = computed(() => `${t("freePlay.eloLabel")}. ${t("freePlay.eloRangeNote")}`);

const copied = ref(false);
let copiedTimer: ReturnType<typeof setTimeout> | undefined;
onScopeDispose(() => {
	if (copiedTimer) clearTimeout(copiedTimer);
});

async function copyMoves() {
	try {
		await navigator.clipboard.writeText(fullPgn.value);
	} catch {
		return;
	}

	copied.value = true;
	if (copiedTimer) clearTimeout(copiedTimer);
	copiedTimer = setTimeout(() => (copied.value = false), 1500);
}
</script>

<template>
	<div
		class="status-content free-play-panel"
		aria-live="polite"
	>
		<div class="task-label-row">
			<span class="task-label">{{ t("freePlay.label") }}</span>
			<span class="status-tools">
				<button
					type="button"
					class="tool-btn"
					:class="{ copied }"
					:disabled="!fullPgn"
					:title="copied ? t('freePlay.copied') : t('freePlay.copyMoves')"
					:aria-label="copied ? t('freePlay.copied') : t('freePlay.copyMoves')"
					@click="copyMoves"
				>
					<Icon
						:name="copied ? 'check' : 'copy'"
						:size="15"
					/>
				</button>
				<a
					class="tool-btn"
					:href="pgnAnalysisUrl"
					target="_blank"
					rel="noopener noreferrer"
					:title="t('freePlay.analyzeGame')"
					:aria-label="t('freePlay.analyzeGame')"
				>
					<Icon
						name="microscope"
						:size="15"
					/>
				</a>
			</span>
		</div>
		<p class="status-text"><MoveText :text="statusText" /></p>

		<div
			class="elo-field"
			:class="{ locked: !isSetup }"
			:title="isSetup ? eloNote : t('freePlay.eloLockedNote')"
		>
			<div class="elo-inline-row">
				<label for="maia-elo-slider">{{ t("freePlay.eloShort") }}</label>
				<input
					id="maia-elo-slider"
					v-model.number="elo"
					type="range"
					class="elo-slider"
					:min="MAIA_ELO_MIN"
					:max="MAIA_ELO_MAX"
					step="50"
					:disabled="!isSetup"
				/>
				<span class="elo-value">{{ elo }}</span>
			</div>
		</div>

		<div class="status-actions">
			<button
				v-if="isSetup"
				class="primary-button"
				type="button"
				@click="begin"
			>
				{{ t("freePlay.start") }}
				<kbd class="hotkey-kbd">Space</kbd>
			</button>
			<button
				v-else
				class="secondary-button"
				type="button"
				@click="restart"
			>
				{{ t("freePlay.restart") }}
				<kbd class="hotkey-kbd">R</kbd>
			</button>
			<button
				class="text-button free-play-back"
				type="button"
				:title="`${t('freePlay.back')} (Esc)`"
				@click="stop"
			>
				{{ t("freePlay.back") }}
			</button>
		</div>
	</div>
</template>
