<script setup lang="ts">
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { Config } from "chessground/config";
import type { Key } from "chessground/types";
import { onMounted, ref, watch } from "vue";

import type { BoardColor, RepertoireMove } from "../lib/types";

const props = defineProps<{
	fen: string;
	orientation: BoardColor;
	dests: Map<string, string[]>;
	interactive: boolean;
	lastMove: RepertoireMove | null;
	hintMoves: RepertoireMove[];
	resetKey: number;
}>();

const emit = defineEmits<{
	move: [{ from: string; to: string }];
}>();

const element = ref<HTMLElement>();
let board: Api | undefined;

function config(): Config {
	const dests = new Map<Key, Key[]>();

	for (const [from, targets] of props.dests) {
		dests.set(from as Key, targets as Key[]);
	}

	return {
		fen: props.fen,
		orientation: props.orientation,
		turnColor: props.fen.split(" ")[1] === "w" ? "white" : "black",
		coordinates: true,
		autoCastle: true,
		lastMove: props.lastMove
			? ([props.lastMove.from, props.lastMove.to] as [Key, Key])
			: undefined,
		highlight: { lastMove: true, check: true },
		animation: { enabled: true, duration: 180 },
		movable: {
			free: false,
			color: props.interactive ? props.orientation : undefined,
			dests,
			showDests: true,
			events: {
				after: (from, to) => emit("move", { from, to }),
			},
		},
		premovable: { enabled: false },
		drawable: {
			enabled: false,
			autoShapes: props.hintMoves.map((move) => ({
				orig: move.from as Key,
				dest: move.to as Key,
				brush: "blue",
			})),
		},
	};
}

onMounted(() => {
	if (element.value) board = Chessground(element.value, config());
});

watch(
	() => [
		props.fen,
		props.orientation,
		props.interactive,
		props.resetKey,
		props.lastMove?.id,
		props.hintMoves,
		props.dests,
	],
	() => board?.set(config())
);
</script>

<template>
	<div
		ref="element"
		class="chess-board"
	/>
</template>
