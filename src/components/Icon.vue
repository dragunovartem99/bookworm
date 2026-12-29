<script setup lang="ts">
import flameSvg from "@tabler/icons/filled/flame.svg?raw";
import starSvg from "@tabler/icons/filled/star.svg?raw";
import arrowBackUpSvg from "@tabler/icons/outline/arrow-back-up.svg?raw";
import checkSvg from "@tabler/icons/outline/check.svg?raw";
import chevronDownSvg from "@tabler/icons/outline/chevron-down.svg?raw";
import cloudCheckSvg from "@tabler/icons/outline/cloud-check.svg?raw";
import cloudOffSvg from "@tabler/icons/outline/cloud-off.svg?raw";
import copySvg from "@tabler/icons/outline/copy.svg?raw";
import dotsSvg from "@tabler/icons/outline/dots.svg?raw";
import librarySvg from "@tabler/icons/outline/library.svg?raw";
import logoutSvg from "@tabler/icons/outline/logout.svg?raw";
import microscopeSvg from "@tabler/icons/outline/microscope.svg?raw";
import plusSvg from "@tabler/icons/outline/plus.svg?raw";
import refreshSvg from "@tabler/icons/outline/refresh.svg?raw";
import searchSvg from "@tabler/icons/outline/search.svg?raw";
import trashSvg from "@tabler/icons/outline/trash.svg?raw";
import xSvg from "@tabler/icons/outline/x.svg?raw";
import { computed } from "vue";

export type IconName =
	| "arrow-back-up"
	| "check"
	| "chevron-down"
	| "copy"
	| "cloud-check"
	| "cloud-off"
	| "dots"
	| "flame"
	| "library"
	| "logout"
	| "microscope"
	| "plus"
	| "refresh"
	| "search"
	| "star"
	| "trash"
	| "x";

const ICONS: Record<IconName, string> = {
	"arrow-back-up": innerSvg(arrowBackUpSvg),
	"check": innerSvg(checkSvg),
	"chevron-down": innerSvg(chevronDownSvg),
	"copy": innerSvg(copySvg),
	"cloud-check": innerSvg(cloudCheckSvg),
	"cloud-off": innerSvg(cloudOffSvg),
	"dots": innerSvg(dotsSvg),
	"flame": innerSvg(flameSvg),
	"library": innerSvg(librarySvg),
	"logout": innerSvg(logoutSvg),
	"microscope": innerSvg(microscopeSvg),
	"plus": innerSvg(plusSvg),
	"refresh": innerSvg(refreshSvg),
	"search": innerSvg(searchSvg),
	"star": innerSvg(starSvg),
	"trash": innerSvg(trashSvg),
	"x": innerSvg(xSvg),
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
const isFilled = computed(() => name === "flame" || name === "star");
</script>

<template>
	<svg
		class="app-icon"
		viewBox="0 0 24 24"
		:width="size"
		:height="size"
		:fill="isFilled ? 'currentColor' : 'none'"
		:stroke="isFilled ? 'none' : 'currentColor'"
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
