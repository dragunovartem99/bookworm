<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import Icon from "./Icon.vue";

defineProps<{
	syncing: boolean;
}>();

const emit = defineEmits<{
	"add": [];
	"sync": [];
	"browse": [];
	"reset-chapter": [];
	"reset-study": [];
	"remove": [];
}>();

const { t } = useI18n();
const open = ref(false);
const root = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const popover = ref<HTMLElement>();

function items() {
	return Array.from(
		popover.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []
	);
}

function close({ restoreFocus = false }: { restoreFocus?: boolean } = {}) {
	open.value = false;
	if (restoreFocus) trigger.value?.focus();
}

function toggleMenu() {
	if (open.value) close();
	else open.value = true;
}

function openMenu({ focusLast = false }: { focusLast?: boolean } = {}) {
	open.value = true;
	void nextTick(() => {
		const list = items();
		(focusLast ? list.at(-1) : list[0])?.focus();
	});
}

function onTriggerKeydown(event: KeyboardEvent) {
	if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
	event.preventDefault();
	openMenu({ focusLast: event.key === "ArrowUp" });
}

function onMenuKeydown(event: KeyboardEvent) {
	if (event.key === "Escape") {
		event.preventDefault();
		close({ restoreFocus: true });
		return;
	}
	if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

	event.preventDefault();
	const list = items();
	const current = list.indexOf(document.activeElement as HTMLButtonElement);
	const step = event.key === "ArrowDown" ? 1 : -1;
	const next = (current + step + list.length) % list.length;
	list[next]?.focus();
}

function runAction(action: () => void) {
	close({ restoreFocus: true });
	action();
}

function onPointerDown(event: PointerEvent) {
	if (event.target instanceof Node && !root.value?.contains(event.target)) close();
}

function onDocumentKeydown(event: KeyboardEvent) {
	if (event.key === "Escape") close({ restoreFocus: true });
}

watch(open, (isOpen, _previous, onCleanup) => {
	if (!isOpen) return;

	document.addEventListener("pointerdown", onPointerDown);
	document.addEventListener("keydown", onDocumentKeydown);
	onCleanup(() => {
		document.removeEventListener("pointerdown", onPointerDown);
		document.removeEventListener("keydown", onDocumentKeydown);
	});
});
</script>

<template>
	<div
		ref="root"
		class="study-menu"
	>
		<button
			ref="trigger"
			type="button"
			class="menu-trigger"
			:aria-label="t('study.menu')"
			:title="t('study.menu')"
			aria-haspopup="menu"
			:aria-expanded="open"
			@click="toggleMenu"
			@keydown="onTriggerKeydown"
		>
			<Icon
				name="dots"
				:size="18"
			/>
		</button>

		<div
			v-if="open"
			ref="popover"
			class="menu-popover"
			role="menu"
			:aria-label="t('study.menu')"
			@keydown="onMenuKeydown"
		>
			<button
				type="button"
				class="menu-item"
				role="menuitem"
				:disabled="syncing"
				@click="runAction(() => emit('sync'))"
			>
				<Icon name="refresh" />
				<span>{{ syncing ? t("study.syncing") : t("study.sync") }}</span>
			</button>

			<button
				type="button"
				class="menu-item"
				role="menuitem"
				@click="runAction(() => emit('browse'))"
			>
				<Icon name="library" />
				<span>{{ t("study.browse") }}</span>
			</button>

			<button
				type="button"
				class="menu-item"
				role="menuitem"
				@click="runAction(() => emit('add'))"
			>
				<Icon name="plus" />
				<span>{{ t("study.add") }}</span>
			</button>

			<div
				class="menu-separator"
				role="separator"
			/>

			<button
				type="button"
				class="menu-item"
				role="menuitem"
				@click="runAction(() => emit('reset-chapter'))"
			>
				<Icon name="arrow-back-up" />
				<span>{{ t("study.resetChapter") }}</span>
			</button>

			<button
				type="button"
				class="menu-item"
				role="menuitem"
				@click="runAction(() => emit('reset-study'))"
			>
				<Icon name="arrow-back-up" />
				<span>{{ t("study.resetStudy") }}</span>
			</button>

			<div
				class="menu-separator"
				role="separator"
			/>

			<button
				type="button"
				class="menu-item danger"
				role="menuitem"
				@click="runAction(() => emit('remove'))"
			>
				<Icon name="trash" />
				<span>{{ t("study.remove") }}</span>
			</button>
		</div>
	</div>
</template>

<style scoped>
.study-menu {
	position: relative;
}

.menu-trigger {
	display: grid;
	place-items: center;
	width: 40px;
	height: 40px;
	padding: 0;
	border: 1px solid var(--line);
	border-radius: 10px;
	background: var(--surface);
	color: var(--muted);
	transition:
		background 0.15s ease,
		border-color 0.15s ease,
		color 0.15s ease;
}

.menu-trigger:hover,
.menu-trigger[aria-expanded="true"] {
	border-color: #465566;
	background: var(--surface-raised);
	color: var(--text);
}

.menu-popover {
	position: absolute;
	top: calc(100% + 8px);
	right: 0;
	z-index: 30;
	width: 272px;
	max-width: calc(100vw - 32px);
	padding: 5px;
	border: 1px solid #364251;
	border-radius: 12px;
	background: #1a222c;
	box-shadow:
		0 18px 48px #0008,
		0 2px 8px #0004;
	animation: menu-in 120ms ease-out;
}

.menu-item {
	display: flex;
	align-items: center;
	gap: 12px;
	width: 100%;
	height: 40px;
	padding: 0 10px;
	border: 0;
	border-radius: 7px;
	background: transparent;
	color: var(--text);
	font-size: 13px;
	line-height: 1.35;
	text-align: left;
	white-space: nowrap;
}

.menu-item .app-icon {
	color: #9aa7b5;
}

.menu-item:focus {
	outline: none;
}

.menu-item:hover:not(:disabled),
.menu-item:focus-visible {
	background: var(--surface-raised);
}

.menu-item:hover:not(:disabled) svg,
.menu-item:focus-visible svg {
	color: var(--accent);
}

.menu-item:disabled {
	cursor: default;
	opacity: 0.55;
}

.menu-item.danger,
.menu-item.danger svg {
	color: var(--danger);
}

.menu-item.danger:hover,
.menu-item.danger:focus-visible {
	background: #efa19612;
}

.menu-item.danger:hover svg,
.menu-item.danger:focus-visible svg {
	color: var(--danger);
}

.menu-separator {
	height: 1px;
	margin: 5px 6px;
	background: var(--line);
}

.study-menu {
	flex: none;
}

@keyframes menu-in {
	from {
		opacity: 0;
		transform: translateY(-4px);
	}

	to {
		opacity: 1;
		transform: translateY(0);
	}
}
</style>
