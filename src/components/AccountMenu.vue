<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import type { SyncStatus } from "../composables/useProgressSync";
import type { SyncUser } from "../lib/sync-types";
import Icon from "./Icon.vue";
import LichessMark from "./LichessMark.vue";

const props = defineProps<{
	user: SyncUser | null;
	signedIn: boolean;
	status: SyncStatus;
	error: string;
	connecting: boolean;
}>();

const emit = defineEmits<{
	signIn: [];
	signOut: [];
	sync: [];
	browse: [];
}>();

const { t } = useI18n();
const open = ref<boolean>(false);
const root = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const manualPulse = ref(false);
let manualPulseTimer: ReturnType<typeof setTimeout> | undefined;

const isSyncing = computed(() => props.status === "syncing" || manualPulse.value);
const dotStatus = computed(() => (isSyncing.value ? "syncing" : props.status));
const statusText = computed(() => {
	if (isSyncing.value) return t("sync.statusSyncing");
	if (props.status === "offline") return t("sync.statusOffline");
	return t("sync.statusSynced");
});

onScopeDispose(() => {
	if (manualPulseTimer) clearTimeout(manualPulseTimer);
});

function syncNow() {
	close(true);
	manualPulse.value = true;
	if (manualPulseTimer) clearTimeout(manualPulseTimer);
	manualPulseTimer = setTimeout(() => (manualPulse.value = false), 1000);
	emit("sync");
}

function close(restoreFocus = false) {
	open.value = false;
	if (restoreFocus) trigger.value?.focus();
}

function run(action: () => void) {
	close(true);
	action();
}

function onPointerDown(event: PointerEvent) {
	if (event.target instanceof Node && !root.value?.contains(event.target)) close();
}

function onKeydown(event: KeyboardEvent) {
	if (event.key === "Escape" && open.value) {
		event.preventDefault();
		close(true);
	}
}

watch(open, (isOpen, _old, onCleanup) => {
	if (!isOpen) return;
	document.addEventListener("pointerdown", onPointerDown);
	document.addEventListener("keydown", onKeydown);
	onCleanup(() => {
		document.removeEventListener("pointerdown", onPointerDown);
		document.removeEventListener("keydown", onKeydown);
	});
});
</script>

<template>
	<div
		ref="root"
		class="account-menu"
	>
		<button
			v-if="!signedIn"
			class="sign-in-chip"
			type="button"
			:disabled="connecting"
			:title="t('sync.landingTitle')"
			@click="emit('signIn')"
		>
			<LichessMark :size="16" />
			<span>{{ t("sync.signInShort") }}</span>
		</button>

		<template v-else>
			<button
				ref="trigger"
				type="button"
				class="account-chip"
				:class="{ syncing: isSyncing }"
				:aria-label="t('sync.menuLabel')"
				:title="t('sync.menuLabel')"
				aria-haspopup="menu"
				:aria-expanded="open"
				@click="open = !open"
			>
				<span
					class="status-dot"
					:class="dotStatus"
				/>
				<span class="account-name">{{ user?.username }}</span>
				<Icon
					name="chevron-down"
					:size="14"
				/>
			</button>

			<div
				v-if="open"
				class="account-popover"
				role="menu"
				:aria-label="t('sync.menuLabel')"
			>
				<div class="account-card">
					<span class="avatar-badge"><LichessMark :size="20" /></span>
					<div class="account-card-text">
						<strong>{{ user?.username }}</strong>
						<span>{{ t("sync.connectedAs") }}</span>
					</div>
				</div>
				<div
					class="sync-state"
					:class="dotStatus"
				>
					<span
						class="status-dot"
						:class="dotStatus"
					/>
					<span>{{ statusText }}</span>
				</div>
				<p
					v-if="error"
					class="account-error"
				>
					{{ error }}
				</p>

				<div
					class="menu-separator"
					role="separator"
				/>

				<button
					type="button"
					class="menu-item accent-item"
					role="menuitem"
					@click="run(() => emit('browse'))"
				>
					<Icon name="library" />
					<span>{{ t("sync.myStudies") }}</span>
				</button>
				<button
					type="button"
					class="menu-item"
					role="menuitem"
					:disabled="isSyncing"
					@click="syncNow"
				>
					<Icon
						name="refresh"
						:class="{ spin: isSyncing }"
					/>
					<span>{{ isSyncing ? t("sync.syncing") : t("sync.syncNow") }}</span>
				</button>

				<div
					class="menu-separator"
					role="separator"
				/>

				<button
					type="button"
					class="menu-item muted-item"
					role="menuitem"
					@click="run(() => emit('signOut'))"
				>
					<Icon name="logout" />
					<span class="logout-copy">
						{{ t("sync.signOut") }}
						<small>{{ t("sync.signOutNote") }}</small>
					</span>
				</button>
			</div>
		</template>
	</div>
</template>

<style scoped>
.account-menu {
	position: relative;
	flex: none;
}

.sign-in-chip,
.account-chip {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	height: 38px;
	padding: 0 13px;
	border: 1px solid var(--line);
	border-radius: 999px;
	background: var(--surface);
	color: var(--text);
	font-size: 13px;
	font-weight: 600;
	transition:
		border-color 0.15s ease,
		background 0.15s ease,
		color 0.15s ease;
}

.sign-in-chip {
	border-color: #3b546d;
	color: var(--accent);
}

.sign-in-chip:hover,
.account-chip:hover,
.account-chip[aria-expanded="true"] {
	border-color: #5c85a8;
	background: var(--surface-raised);
}

.account-chip.syncing {
	border-color: rgb(255 255 255 / 55%);
	animation: chip-pulse 1.2s ease-in-out infinite;
}

.account-name {
	max-width: 150px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.status-dot {
	position: relative;
	width: 7px;
	height: 7px;
	flex: none;
	border-radius: 50%;
	background: #78c6a3;
}

.status-dot.syncing {
	background: #fff;
}

.status-dot.syncing::after {
	position: absolute;
	inset: -4px;
	border: 1.5px solid rgb(255 255 255 / 90%);
	border-radius: 50%;
	animation: sync-ring 1.2s ease-out infinite;
	content: "";
}

.status-dot.offline {
	background: #e6b86a;
}

.account-popover {
	position: absolute;
	top: calc(100% + 10px);
	right: 0;
	z-index: 40;
	width: 286px;
	padding: 6px;
	border: 1px solid #364251;
	border-radius: 14px;
	background: #1a222c;
	box-shadow:
		0 20px 54px #000a,
		0 2px 8px #0005;
	animation: menu-in 120ms ease-out;
}

.account-card {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 10px 10px 8px;
}

.avatar-badge {
	display: grid;
	place-items: center;
	width: 36px;
	height: 36px;
	flex: none;
	border: 1px solid #384b61;
	border-radius: 10px;
	background: #202c3a;
	color: var(--accent);
}

.account-card-text {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.account-card-text strong {
	overflow: hidden;
	font-size: 14px;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.account-card-text span {
	color: var(--muted);
	font-size: 12px;
}

.sync-state {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 2px 10px 10px;
	color: var(--muted);
	font-size: 12px;
}

.sync-state.offline {
	color: #e6b86a;
}

.account-error {
	margin: 0 10px 8px;
	color: var(--danger);
	font-size: 12px;
	line-height: 1.4;
}

.menu-separator {
	height: 1px;
	margin: 4px 6px;
	background: var(--line);
}

.menu-item {
	display: flex;
	align-items: center;
	gap: 11px;
	width: 100%;
	min-height: 40px;
	padding: 6px 10px;
	border: 0;
	border-radius: 8px;
	background: transparent;
	color: var(--text);
	font-size: 13px;
	text-align: left;
}

.menu-item:hover:not(:disabled) {
	background: var(--surface-raised);
}

.menu-item:disabled {
	opacity: 0.6;
}

.accent-item {
	color: #d6ecff;
}

.accent-item .app-icon {
	color: var(--accent);
}

.muted-item .app-icon {
	color: var(--muted);
}

.logout-copy {
	display: flex;
	min-width: 0;
	flex-direction: column;
	gap: 1px;
}

.logout-copy small {
	color: var(--muted);
	font-size: 11px;
}

.spin {
	animation: spin 1s linear infinite;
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

@keyframes sync-ring {
	from {
		opacity: 0.95;
		transform: scale(0.7);
	}
	to {
		opacity: 0;
		transform: scale(1.8);
	}
}

@keyframes chip-pulse {
	50% {
		box-shadow: 0 0 0 4px rgb(255 255 255 / 12%);
	}
}

@keyframes spin {
	to {
		transform: rotate(360deg);
	}
}

@media (max-width: 480px) {
	.account-name {
		max-width: 84px;
	}
}
</style>
