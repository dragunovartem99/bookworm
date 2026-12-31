<script setup lang="ts">
import { ChessBoard as PackageBoard, HINT_BRUSHES } from "@dragunovartem99/vue-chessground";
import type { BoardMove } from "@dragunovartem99/vue-chessground";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import { hintShapes, toBoardEvent, toSquareMove } from "../lib/board-config";
import type { BoardColor, HintArrow, PromotionLetter } from "../lib/types";

const {
	fen,
	orientation,
	dests,
	interactive,
	premoveEnabled,
	premove,
	lastMove,
	hintArrows,
	resetKey,
	animationDuration = 180,
} = defineProps<{
	fen: string;
	orientation: BoardColor;
	dests: Map<string, string[]>;
	interactive: boolean;
	premoveEnabled: boolean;
	premove: { from: string; to: string } | null;
	lastMove: { from: string; to: string } | null;
	hintArrows: HintArrow[];
	resetKey: number;
	animationDuration?: number;
}>();

const emit = defineEmits<{
	move: [{ from: string; to: string; promotion?: PromotionLetter }];
	premove: [{ from: string; to: string }];
	premoveCancel: [];
}>();

const { t } = useI18n();

const shapes = computed(() => hintShapes(hintArrows));
const canInteract = computed(() => interactive || premoveEnabled);
const movableColor = computed(() => (canInteract.value ? orientation : undefined));
const lastMoveInput = computed(() => toSquareMove(lastMove));
const premoveInput = computed(() => toSquareMove(premove));
const labels = computed(() => ({
	queen: t("board.piece.queen"),
	rook: t("board.piece.rook"),
	bishop: t("board.piece.bishop"),
	knight: t("board.piece.knight"),
}));

function onMove(move: BoardMove) {
	emit("move", toBoardEvent(move));
}
</script>

<template>
	<PackageBoard
		class="chess-board-wrap"
		:fen="fen"
		:dests="dests"
		:orientation="orientation"
		:last-move="lastMoveInput"
		:interactive="canInteract"
		:movable-color="movableColor"
		:premove="premoveEnabled"
		:premove-move="premoveInput"
		:shapes="shapes"
		:brushes="HINT_BRUSHES"
		:drawable="false"
		:animation-duration="animationDuration"
		:reset-key="resetKey"
		:promotion-label="$t('board.promotion')"
		:promotion-labels="labels"
		@move="onMove"
		@premove="emit('premove', $event)"
		@premove-cancel="emit('premoveCancel')"
	/>
</template>
