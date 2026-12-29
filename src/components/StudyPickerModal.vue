<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import { i18n } from "../i18n";
import type { LichessStudySummary } from "../lib/lichess-account";
import Icon from "./Icon.vue";
import LichessMark from "./LichessMark.vue";

const props = defineProps<{
	open: boolean;
	loading: boolean;
	importing: boolean;
	items: LichessStudySummary[];
	query: string;
	selected: Record<string, boolean>;
	selectedCount: number;
	importedIds: string[];
	progress: { done: number; total: number };
	error: string;
}>();

const emit = defineEmits<{
	"update:query": [value: string];
	"toggle": [id: string];
	"close": [];
	"select-all": [];
	"clear": [];
	"import": [];
	"retry": [];
}>();

const { t } = useI18n();
const searchInput = ref<HTMLInputElement>();
const addedSet = computed(() => new Set(props.importedIds));

function isAdded(id: string) {
	return addedSet.value.has(id);
}

function formatDate(ts: number): string {
	if (!ts) return "";
	return new Intl.DateTimeFormat(i18n.global.locale.value, {
		day: "numeric",
		month: "short",
		year: "numeric",
	}).format(new Date(ts));
}

function onInput(event: Event) {
	emit("update:query", (event.target as HTMLInputElement).value);
}

function onDocumentKeydown(event: KeyboardEvent) {
	if (event.key === "Escape") emit("close");
}

watch(
	() => props.open,
	(isOpen, _old, onCleanup) => {
		if (!isOpen) return;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		document.addEventListener("keydown", onDocumentKeydown);
		void nextTick(() => searchInput.value?.focus());
		onCleanup(() => {
			document.body.style.overflow = previousOverflow;
			document.removeEventListener("keydown", onDocumentKeydown);
		});
	},
	{ immediate: true }
);
</script>

<template>
	<Teleport to="body">
		<Transition name="picker-fade">
			<div
				v-if="open"
				class="picker-backdrop"
				@click.self="emit('close')"
			>
				<section
					class="picker-dialog"
					role="dialog"
					aria-modal="true"
					:aria-label="t('picker.title')"
				>
					<header class="picker-header">
						<div class="picker-title-row">
							<span class="picker-mark"><LichessMark :size="24" /></span>
							<div>
								<h2>{{ t("picker.title") }}</h2>
								<p>{{ t("picker.subtitle") }}</p>
							</div>
						</div>
						<button
							class="icon-close"
							type="button"
							:aria-label="t('picker.cancel')"
							@click="emit('close')"
						>
							<Icon
								name="x"
								:size="18"
							/>
						</button>
					</header>

					<div class="picker-tools">
						<label class="search-box">
							<Icon
								name="search"
								:size="16"
							/>
							<input
								ref="searchInput"
								type="text"
								:value="query"
								:placeholder="t('picker.searchPlaceholder')"
								autocomplete="off"
								@input="onInput"
							/>
						</label>
						<div class="select-bar">
							<span class="selected-pill">{{
								t("picker.selectedCount", { count: selectedCount })
							}}</span>
							<div class="select-links">
								<button
									type="button"
									:disabled="loading || importing"
									@click="emit('select-all')"
								>
									{{ t("picker.selectAll") }}
								</button>
								<span aria-hidden="true">·</span>
								<button
									type="button"
									:disabled="loading || importing"
									@click="emit('clear')"
								>
									{{ t("picker.clear") }}
								</button>
							</div>
						</div>
					</div>

					<div class="picker-body">
						<div
							v-if="loading"
							class="skeleton-list"
							aria-live="polite"
						>
							<p class="loading-caption">{{ t("picker.loadingList") }}</p>
							<div
								v-for="n in 5"
								:key="n"
								class="skeleton-row"
							>
								<span class="skeleton-box" />
								<div class="skeleton-lines"><i /><i /></div>
							</div>
						</div>

						<div
							v-else-if="error && items.length === 0"
							class="picker-empty"
							role="alert"
						>
							<p>{{ error }}</p>
							<button
								class="secondary-button compact"
								type="button"
								@click="emit('retry')"
							>
								{{ t("picker.retry") }}
							</button>
						</div>

						<ul
							v-else-if="items.length > 0"
							class="study-list"
							:aria-label="t('picker.title')"
						>
							<li
								v-for="item in items"
								:key="item.id"
							>
								<label
									class="study-row"
									:class="{
										checked: Boolean(selected[item.id]) && !isAdded(item.id),
										added: isAdded(item.id),
									}"
								>
									<input
										type="checkbox"
										class="study-check"
										:checked="Boolean(selected[item.id]) && !isAdded(item.id)"
										:disabled="isAdded(item.id) || importing"
										@change="emit('toggle', item.id)"
									/>
									<span class="study-info">
										<strong>{{ item.title }}</strong>
										<small v-if="formatDate(item.updatedAt)">{{
											formatDate(item.updatedAt)
										}}</small>
									</span>
									<span
										v-if="isAdded(item.id)"
										class="added-badge"
										>{{ t("picker.alreadyAdded") }}</span
									>
								</label>
							</li>
						</ul>

						<div
							v-else
							class="picker-empty"
						>
							<p>{{ query.trim() ? t("picker.emptySearch") : t("picker.empty") }}</p>
						</div>

						<p
							v-if="error && items.length > 0 && !importing"
							class="picker-inline-error"
							role="alert"
						>
							{{ error }}
						</p>
					</div>

					<footer class="picker-footer">
						<span class="footer-hint">{{
							importing
								? t("picker.importing", progress)
								: t("picker.selectedCount", { count: selectedCount })
						}}</span>
						<div class="footer-buttons">
							<button
								class="secondary-button compact"
								type="button"
								@click="emit('close')"
							>
								{{ t("import.cancel") }}
							</button>
							<button
								class="primary-button compact"
								type="button"
								:disabled="loading || importing || selectedCount === 0"
								@click="emit('import')"
							>
								{{
									importing
										? t("picker.importing", progress)
										: t("picker.importButton", { count: selectedCount })
								}}
							</button>
						</div>
					</footer>
				</section>
			</div>
		</Transition>
	</Teleport>
</template>

<style scoped>
.picker-backdrop {
	position: fixed;
	inset: 0;
	z-index: 100;
	display: grid;
	place-items: center;
	padding: 20px;
	background: rgb(7 11 16 / 72%);
	backdrop-filter: blur(6px);
}

.picker-dialog {
	display: flex;
	flex-direction: column;
	width: min(620px, 100%);
	max-height: min(86vh, 780px);
	overflow: hidden;
	border: 1px solid #364251;
	border-radius: 18px;
	background: #171d25;
	box-shadow:
		0 30px 90px rgb(0 0 0 / 65%),
		0 0 0 1px rgb(255 255 255 / 3%);
}

.picker-header {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 16px;
	padding: 22px 24px 16px;
}

.picker-title-row {
	display: flex;
	align-items: flex-start;
	gap: 14px;
	min-width: 0;
}

.picker-mark {
	display: grid;
	place-items: center;
	width: 44px;
	height: 44px;
	flex: none;
	border: 1px solid #39536d;
	border-radius: 12px;
	background: #202c3a;
	color: var(--accent);
}

.picker-header h2 {
	margin: 0 0 4px;
	font-size: 18px;
	font-weight: 700;
	letter-spacing: -0.25px;
}

.picker-header p {
	margin: 0;
	color: var(--muted);
	font-size: 12.5px;
	line-height: 1.45;
}

.icon-close {
	display: grid;
	place-items: center;
	width: 34px;
	height: 34px;
	flex: none;
	padding: 0;
	border: 1px solid transparent;
	border-radius: 9px;
	background: transparent;
	color: var(--muted);
}

.icon-close:hover:not(:disabled) {
	border-color: var(--line);
	background: var(--surface-raised);
	color: var(--text);
}

.picker-tools {
	padding: 0 24px 14px;
	border-bottom: 1px solid var(--line);
}

.search-box {
	display: flex;
	align-items: center;
	gap: 10px;
	height: 42px;
	padding: 0 13px;
	border: 1px solid var(--line);
	border-radius: 10px;
	background: #11171e;
	color: var(--muted);
	transition: border-color 0.15s ease;
}

.search-box:focus-within {
	border-color: #6ea9d6;
	color: var(--accent);
}

.search-box input {
	width: 100%;
	border: 0;
	outline: 0;
	background: transparent;
	color: var(--text);
	font-size: 13.5px;
}

.search-box input::placeholder {
	color: #687787;
}

.select-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 11px;
}

.selected-pill {
	color: #c3d4e5;
	font-size: 12px;
	font-weight: 600;
}

.select-links {
	display: flex;
	align-items: center;
	gap: 8px;
	color: var(--muted);
	font-size: 12px;
}

.select-links button {
	padding: 0;
	border: 0;
	border-bottom: 1px solid transparent;
	background: transparent;
	color: var(--accent);
	font-size: 12px;
}

.select-links button:hover:not(:disabled) {
	border-color: currentColor;
}

.picker-body {
	flex: 1;
	min-height: 220px;
	overflow-y: auto;
	padding: 10px 14px;
}

.study-list {
	display: flex;
	flex-direction: column;
	gap: 5px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.study-row {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 11px 12px;
	border: 1px solid transparent;
	border-radius: 11px;
	cursor: pointer;
	transition:
		background 0.12s ease,
		border-color 0.12s ease;
}

.study-row:hover:not(.added) {
	background: var(--surface-raised);
}

.study-row.checked {
	border-color: #3e6487;
	background: #1d2b3a;
}

.study-row.added {
	cursor: default;
	opacity: 0.65;
}

.study-check {
	width: 17px;
	height: 17px;
	flex: none;
	margin: 0;
	accent-color: #8acbff;
	cursor: inherit;
}

.study-info {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
}

.study-info strong {
	overflow: hidden;
	font-size: 13.5px;
	font-weight: 600;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.study-info small {
	color: var(--muted);
	font-size: 11.5px;
}

.added-badge {
	flex: none;
	padding: 3px 8px;
	border: 1px solid #2f4b3f;
	border-radius: 999px;
	background: #1a2b24;
	color: #8fd4b4;
	font-size: 11px;
}

.picker-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 14px;
	padding: 44px 20px;
	color: var(--muted);
	font-size: 13.5px;
	text-align: center;
}

.picker-empty p {
	margin: 0;
	line-height: 1.5;
}

.picker-inline-error {
	margin: 8px 10px 4px;
	color: var(--danger);
	font-size: 12.5px;
	line-height: 1.45;
}

.skeleton-list {
	padding: 2px 4px;
}

.loading-caption {
	margin: 6px 6px 14px;
	color: var(--muted);
	font-size: 12.5px;
}

.skeleton-row {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 11px 12px;
}

.skeleton-box,
.skeleton-lines i {
	border-radius: 6px;
	background: linear-gradient(90deg, #202935 25%, #2b3645 50%, #202935 75%);
	background-size: 200% 100%;
	animation: shimmer 1.4s infinite linear;
}

.skeleton-box {
	width: 17px;
	height: 17px;
}

.skeleton-lines {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 7px;
}

.skeleton-lines i {
	height: 11px;
}

.skeleton-lines i:first-child {
	width: 65%;
}

.skeleton-lines i:last-child {
	width: 30%;
}

.picker-footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 14px 24px;
	border-top: 1px solid var(--line);
	background: #151b22;
}

.footer-hint {
	color: var(--muted);
	font-size: 12.5px;
	font-variant-numeric: tabular-nums;
}

.footer-buttons {
	display: flex;
	gap: 10px;
}

.footer-buttons .secondary-button,
.footer-buttons .primary-button {
	min-height: 42px;
	gap: 8px;
	white-space: nowrap;
}

.secondary-button {
	border: 1px solid var(--line);
}

.picker-fade-enter-active,
.picker-fade-leave-active {
	transition: opacity 0.16s ease;
}

.picker-fade-enter-active .picker-dialog,
.picker-fade-leave-active .picker-dialog {
	transition:
		transform 0.18s ease,
		opacity 0.18s ease;
}

.picker-fade-enter-from,
.picker-fade-leave-to {
	opacity: 0;
}

.picker-fade-enter-from .picker-dialog,
.picker-fade-leave-to .picker-dialog {
	opacity: 0;
	transform: translateY(10px) scale(0.985);
}

@keyframes shimmer {
	to {
		background-position: -200% 0;
	}
}

@media (max-width: 560px) {
	.picker-header,
	.picker-tools {
		padding-left: 16px;
		padding-right: 16px;
	}

	.picker-footer {
		flex-direction: column;
		align-items: stretch;
		padding: 12px 16px;
	}

	.footer-buttons {
		width: 100%;
	}

	.footer-buttons button {
		flex: 1;
		padding: 0 12px;
		font-size: 12px;
	}

	.study-info strong {
		white-space: normal;
	}
}
</style>
