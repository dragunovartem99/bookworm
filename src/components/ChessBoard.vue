<script setup lang="ts">
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import { onMounted, ref, watch } from "vue";

import { arrowShapes, boardConfig } from "../lib/board-config";
import { isPromotionTarget } from "../lib/free-play";
import type { PromotionLetter } from "../lib/maia/position";
import type { BoardColor, HintArrow } from "../lib/types";
import PromotionPicker from "./PromotionPicker.vue";

const props = defineProps<{
	fen: string;
	orientation: BoardColor;
	dests: Map<string, string[]>;
	interactive: boolean;
	premoveEnabled: boolean;
	premove: { from: string; to: string } | null;
	lastMove: { from: string; to: string } | null;
	hintArrows: HintArrow[];
	resetKey: number;
}>();

const emit = defineEmits<{
	move: [{ from: string; to: string; promotion?: PromotionLetter }];
	premove: [{ from: string; to: string }];
	premoveCancel: [];
}>();

const element = ref<HTMLElement>();
let board: Api | undefined;
const pendingPromotion = ref<{ from: string; to: string }>();

function config() {
	return boardConfig({
		fen: props.fen,
		orientation: props.orientation,
		dests: props.dests,
		interactive: props.interactive,
		premoveEnabled: props.premoveEnabled,
		lastMove: props.lastMove,
		hintArrows: props.hintArrows,
		onAfter: handleAfter,
		onPremove: (move) => emit("premove", move),
		onPremoveCancel: () => emit("premoveCancel"),
	});
}

function handleAfter(from: string, to: string) {
	if (isPromotionTarget({ fen: props.fen, from, to })) {
		pendingPromotion.value = { from, to };
		board?.set(config());
		return;
	}

	emit("move", { from, to });
}

function promote(promotion: PromotionLetter) {
	const pending = pendingPromotion.value;
	pendingPromotion.value = undefined;
	if (pending) emit("move", { ...pending, promotion });
}

function syncBoard() {
	board?.set(config());
	board?.setAutoShapes(arrowShapes(props.hintArrows));
	if (!props.premove) board?.cancelPremove();
}

watch(
	() => [props.fen, props.resetKey],
	() => {
		pendingPromotion.value = undefined;
	}
);

onMounted(() => {
	if (element.value) board = Chessground(element.value, config());
});

watch(
	() => [
		props.fen,
		props.orientation,
		props.interactive,
		props.premoveEnabled,
		props.premove,
		props.resetKey,
		props.lastMove?.from,
		props.lastMove?.to,
		props.hintArrows,
		props.dests,
	],
	syncBoard
);
</script>

<template>
	<div class="chess-board-wrap">
		<div
			ref="element"
			class="chess-board"
		/>
		<PromotionPicker
			v-if="pendingPromotion"
			:color="fen.split(' ')[1] === 'w' ? 'white' : 'black'"
			@pick="promote"
			@cancel="pendingPromotion = undefined"
		/>
	</div>
</template>
