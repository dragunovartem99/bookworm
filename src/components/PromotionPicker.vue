<script setup lang="ts">
import type { PromotionLetter } from "../lib/maia/position";
import type { BoardColor } from "../lib/types";

const ROLES: { role: string; letter: PromotionLetter; key: string }[] = [
	{ role: "queen", letter: "q", key: "board.piece.queen" },
	{ role: "rook", letter: "r", key: "board.piece.rook" },
	{ role: "bishop", letter: "b", key: "board.piece.bishop" },
	{ role: "knight", letter: "n", key: "board.piece.knight" },
];

defineProps<{ color: BoardColor }>();
const emit = defineEmits<{ pick: [PromotionLetter]; cancel: [] }>();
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
				:title="$t(item.key)"
				@click="emit('pick', item.letter)"
			>
				<piece :class="[item.role, color]" />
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
	display: grid;
	place-items: center;
	width: 3.8rem;
	height: 3.8rem;
	padding: 0.3rem;
	border: 1px solid transparent;
	border-radius: 10px;
	background: var(--surface-raised);
	cursor: pointer;
	transition:
		background-color 0.15s ease,
		border-color 0.15s ease;
}

button:hover {
	border-color: var(--accent);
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
</style>
