<script setup lang="ts">
import { useI18n } from "vue-i18n";

import type { BoardColor, Study } from "../lib/types";

defineProps<{
	studies: Study[];
	study: Study;
	activeStudyId: string;
	selectedChapterId: string;
	selectedColor: BoardColor;
}>();

const emit = defineEmits<{
	"selectStudy": [studyId: string];
	"update:selectedChapterId": [chapterId: string];
	"update:selectedColor": [color: BoardColor];
}>();

const { t } = useI18n();

function onStudyChange(event: Event) {
	emit("selectStudy", (event.target as HTMLSelectElement).value);
}

function onChapterChange(event: Event) {
	emit("update:selectedChapterId", (event.target as HTMLSelectElement).value);
}
</script>

<template>
	<section class="training-controls">
		<label>
			<span>{{ t("study.label") }}</span>
			<select
				:value="activeStudyId"
				@change="onStudyChange"
			>
				<option
					v-for="item in studies"
					:key="item.id"
					:value="item.id"
				>
					{{ item.title }}
				</option>
			</select>
		</label>
		<label>
			<span>{{ t("study.chapter") }}</span>
			<select
				:value="selectedChapterId"
				@change="onChapterChange"
			>
				<option
					v-for="chapter in study.chapters"
					:key="chapter.id"
					:value="chapter.id"
				>
					{{ chapter.title }}
				</option>
			</select>
		</label>
		<fieldset>
			<legend>{{ t("study.trainAs") }}</legend>
			<div class="color-switch">
				<button
					:class="{ active: selectedColor === 'white' }"
					type="button"
					@click="emit('update:selectedColor', 'white')"
				>
					<span class="piece-dot white" /> {{ t("study.white") }}
				</button>
				<button
					:class="{ active: selectedColor === 'black' }"
					type="button"
					@click="emit('update:selectedColor', 'black')"
				>
					<span class="piece-dot black" /> {{ t("study.black") }}
				</button>
			</div>
		</fieldset>
	</section>
</template>
