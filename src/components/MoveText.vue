<script setup lang="ts">
import { computed } from "vue";

import { splitMoves, toFigurines } from "../lib/notation";

const { text } = defineProps<{ text: string }>();
const parts = computed(() => splitMoves(text));
</script>

<template>
	<template
		v-for="(part, index) in parts"
		:key="index"
	>
		<span
			v-if="part.move"
			class="move-highlight"
			>{{ toFigurines(part.text) }}</span
		>
		<template v-else>{{ part.text }}</template>
	</template>
</template>
