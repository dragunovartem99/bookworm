<script setup lang="ts">
import arrowBackUpSvg from "@tabler/icons/outline/arrow-back-up.svg?raw";
import dotsSvg from "@tabler/icons/outline/dots.svg?raw";
import plusSvg from "@tabler/icons/outline/plus.svg?raw";
import refreshSvg from "@tabler/icons/outline/refresh.svg?raw";
import trashSvg from "@tabler/icons/outline/trash.svg?raw";
import { computed } from "vue";

export type IconName = "arrow-back-up" | "dots" | "plus" | "refresh" | "trash";

const ICONS: Record<IconName, string> = {
	"arrow-back-up": innerSvg(arrowBackUpSvg),
	"dots": innerSvg(dotsSvg),
	"plus": innerSvg(plusSvg),
	"refresh": innerSvg(refreshSvg),
	"trash": innerSvg(trashSvg),
};

function innerSvg(raw: string): string {
	return raw
		.replaceAll(/<path stroke="none"[^>]*\/>/gu, "")
		.replace(/<svg\b[^>]*>/u, "")
		.replace("</svg>", "")
		.replaceAll(/\s+/gu, " ")
		.trim();
}

const { name, size = 16 } = defineProps<{ name: IconName; size?: number }>();
const content = computed(() => ICONS[name]);
</script>

<template>
	<svg
		class="app-icon"
		viewBox="0 0 24 24"
		:width="size"
		:height="size"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		v-html="content"
	/>
</template>

<style scoped>
.app-icon {
	display: inline-block;
	flex: none;
}
</style>
