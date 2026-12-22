<script setup lang="ts">
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { Config } from "chessground/config";
import type { DrawBrushes, DrawShape } from "chessground/draw";
import type { Key } from "chessground/types";
import { onMounted, ref, watch } from "vue";

import type { BoardColor, HintArrow, RepertoireMove } from "../lib/types";

const props = defineProps<{
	fen: string;
	orientation: BoardColor;
	dests: Map<string, string[]>;
	interactive: boolean;
	lastMove: RepertoireMove | null;
	hintArrows: HintArrow[];
	resetKey: number;
}>();

const emit = defineEmits<{
	move: [{ from: string; to: string }];
}>();

const element = ref<HTMLElement>();
let board: Api | undefined;

const HINT_BRUSHES: DrawBrushes = {
	green: { key: "g", color: "#15781b", opacity: 1, lineWidth: 10 },
	red: { key: "r", color: "#882020", opacity: 1, lineWidth: 10 },
	blue: { key: "b", color: "#003088", opacity: 1, lineWidth: 10 },
	yellow: { key: "y", color: "#e68f00", opacity: 1, lineWidth: 10 },
	new: { key: "new", color: "#003088", opacity: 1, lineWidth: 10 },
	review: { key: "review", color: "#e68f00", opacity: 1, lineWidth: 10 },
	learned: { key: "learned", color: "#3a3632", opacity: 0.6, lineWidth: 11 },
};

function arrowShapes(): DrawShape[] {
	return props.hintArrows.map(({ move, status }) => ({
		orig: move.from as Key,
		dest: move.to as Key,
		brush: status,
	}));
}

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
			brushes: HINT_BRUSHES,
			autoShapes: arrowShapes(),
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
		props.hintArrows,
		props.dests,
	],
	() => {
		board?.set(config());
		board?.setAutoShapes(arrowShapes());
	}
);
</script>

<template>
	<div
		ref="element"
		class="chess-board"
	/>
</template>
