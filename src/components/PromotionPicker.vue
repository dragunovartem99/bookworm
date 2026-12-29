<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";

import type { PromotionLetter } from "../lib/maia/position";
import type { BoardColor } from "../lib/types";

const ROLES: {
	role: string;
	letter: PromotionLetter;
	code: string;
	shortcut: string;
	key: string;
}[] = [
	{ role: "queen", letter: "q", code: "KeyQ", shortcut: "Q", key: "board.piece.queen" },
	{ role: "rook", letter: "r", code: "KeyR", shortcut: "R", key: "board.piece.rook" },
	{ role: "bishop", letter: "b", code: "KeyB", shortcut: "B", key: "board.piece.bishop" },
	{ role: "knight", letter: "n", code: "KeyN", shortcut: "N", key: "board.piece.knight" },
];

defineProps<{ color: BoardColor }>();
const emit = defineEmits<{ pick: [PromotionLetter]; cancel: [] }>();

function onKeydown(event: KeyboardEvent) {
	if (event.defaultPrevented || event.repeat) return;
	if (event.ctrlKey || event.metaKey || event.altKey) return;

	if (event.key === "Escape") {
		event.preventDefault();
		emit("cancel");
		return;
	}

	const role = ROLES.find((item) => item.code === event.code);
	if (!role) return;
	event.preventDefault();
	emit("pick", role.letter);
}

onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<template>
	<div
		class="promotion-backdrop"
		@click="emit('cancel')"
	>
		<div
			class="promotion-picker cg-wrap"
			role="dialog"
			aria-modal="true"
			:aria-label="$t('board.promotion')"
			@click.stop
		>
			<button
				v-for="item in ROLES"
				:key="item.role"
				type="button"
				:aria-label="$t(item.key)"
				:title="`${$t(item.key)} (${item.shortcut})`"
				@click="emit('pick', item.letter)"
			>
				<piece :class="[item.role, color]" />
				<kbd class="promotion-kbd">{{ item.shortcut }}</kbd>
			</button>
		</div>
	</div>
</template>

<style scoped>
.promotion-backdrop {
	position: absolute;
	inset: 0;
	z-index: 20;
	display: grid;
	place-items: center;
	background: rgb(16 21 27 / 62%);
}

.promotion-picker {
	display: flex;
	gap: 0.5rem;
	padding: 0.65rem;
	border: 1px solid var(--line);
	border-radius: 14px;
	background: var(--surface);
	box-shadow: 0 18px 40px rgb(0 0 0 / 40%);
}

button {
	position: relative;
	display: grid;
	place-items: center;
	width: 3.8rem;
	height: 3.8rem;
	padding: 0.3rem;
	border: 1px solid #c9ae88;
	border-radius: 10px;
	background: #f0d9b5;
	cursor: pointer;
	transition:
		background-color 0.15s ease,
		border-color 0.15s ease,
		box-shadow 0.15s ease;
}

button:hover {
	border-color: var(--accent);
	background: #fae7c6;
	box-shadow: 0 0 0 2px rgb(138 203 255 / 45%);
}

button piece {
	display: block;
	position: static;
	width: 3rem;
	height: 3rem;
	background-repeat: no-repeat;
	background-position: center;
	background-size: contain;
}

.promotion-kbd {
	position: absolute;
	right: 3px;
	bottom: 3px;
	padding: 2px 4px;
	border-radius: 4px;
	background: rgb(16 33 49 / 88%);
	color: #fff;
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: 10px;
	font-weight: 700;
	line-height: 1;
}

@media (hover: none) {
	.promotion-kbd {
		display: none;
	}
}
</style>
