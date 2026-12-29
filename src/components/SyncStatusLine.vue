<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import type { SyncStatus } from "../composables/useProgressSync";
import Icon from "./Icon.vue";

const props = defineProps<{
	signedIn: boolean;
	status: SyncStatus;
}>();

const emit = defineEmits<{
	signIn: [];
	sync: [];
	browse: [];
}>();

const { t } = useI18n();
const label = computed(() => {
	if (!props.signedIn) return t("sync.landingText");
	if (props.status === "syncing") return t("sync.statusSyncing");
	if (props.status === "offline") return t("sync.statusOffline");
	return t("sync.statusSynced");
});
</script>

<template>
	<div
		class="sync-line"
		:class="{ offline: signedIn && status === 'offline' }"
	>
		<span class="line-left">
			<span
				class="status-dot"
				:class="signedIn ? status : 'signed-out'"
			/>
			<span>{{ label }}</span>
		</span>

		<span class="line-actions">
			<button
				type="button"
				class="line-button browse"
				@click="emit('browse')"
			>
				<Icon
					name="library"
					:size="14"
				/>
				{{ t("sync.myStudies") }}
			</button>
			<button
				v-if="signedIn"
				type="button"
				class="line-button"
				:disabled="status === 'syncing'"
				@click="emit('sync')"
			>
				<Icon
					name="cloud-check"
					:size="14"
				/>
				{{ t("sync.syncNow") }}
			</button>
			<button
				v-else
				type="button"
				class="line-button"
				@click="emit('signIn')"
			>
				{{ t("sync.signIn") }}
			</button>
		</span>
	</div>
</template>

<style scoped>
.sync-line {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px 16px;
	margin: 0 0 16px;
	padding: 9px 14px;
	border: 1px solid var(--line);
	border-radius: 10px;
	background: #141a22;
	color: var(--muted);
	font-size: 12px;
}

.line-left,
.line-actions,
.line-button {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.line-button.browse {
	color: var(--accent);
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
	animation: pulse-ring 1.2s ease-out infinite;
	content: "";
}

.status-dot.offline {
	background: #e6b86a;
}

.status-dot.signed-out {
	background: #687787;
}

.line-actions {
	gap: 6px;
}

.line-button {
	padding: 4px 8px;
	border: 1px solid transparent;
	border-radius: 7px;
	background: transparent;
	color: var(--muted);
	font-size: 12px;
}

.line-button:hover:not(:disabled) {
	border-color: var(--line);
	background: var(--surface);
	color: var(--text);
}

.line-button.browse:hover:not(:disabled) {
	color: var(--accent);
}

@keyframes pulse-ring {
	from {
		opacity: 0.95;
		transform: scale(0.7);
	}
	to {
		opacity: 0;
		transform: scale(1.8);
	}
}
</style>
