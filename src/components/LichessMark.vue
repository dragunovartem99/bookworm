<script setup lang="ts">
import knightSvg from "@tabler/icons/outline/chess-knight.svg?raw";
import { computed } from "vue";

const content = knightSvg
	.replace(/<svg\b[^>]*>/u, "")
	.replace("</svg>", "")
	.replaceAll(/\s+/gu, " ")
	.trim();

const { size = 22 } = defineProps<{ size?: number }>();
const html = computed(() => content);
</script>

<template>
	<svg
		class="chess-knight-mark"
		:width="size"
		:height="size"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		v-html="html"
	/>
</template>

<style scoped>
.chess-knight-mark {
	display: block;
	flex: none;
}
</style>
