<script setup lang="ts">
import { useI18n } from "vue-i18n";

import type { SyncStatus } from "../composables/useProgressSync";
import Icon from "./Icon.vue";
import LichessMark from "./LichessMark.vue";

defineProps<{
	signedIn: boolean;
	username: string;
	status: SyncStatus;
	connecting: boolean;
}>();

const emit = defineEmits<{
	signIn: [];
	browse: [];
}>();

const { t } = useI18n();
</script>

<template>
	<div class="sync-card">
		<span class="sync-mark"><LichessMark :size="26" /></span>

		<div class="sync-copy">
			<strong>{{ t("sync.landingTitle") }}</strong>
			<p>{{ t("sync.landingText") }}</p>
		</div>

		<div class="sync-actions">
			<button
				v-if="!signedIn"
				class="sync-signin primary-button"
				type="button"
				:disabled="connecting"
				@click="emit('signIn')"
			>
				<LichessMark :size="18" />
				{{ connecting ? t("auth.connecting") : t("sync.signIn") }}
			</button>
			<template v-else>
				<span class="signed-user">
					<span
						class="status-dot"
						:class="status"
					/>
					{{ username }}
				</span>
				<button
					class="sync-browse secondary-button"
					type="button"
					@click="emit('browse')"
				>
					<Icon
						name="library"
						:size="16"
					/>
					{{ t("sync.myStudies") }}
				</button>
			</template>
			<button
				v-if="!signedIn"
				class="link-browse"
				type="button"
				@click="emit('browse')"
			>
				{{ t("sync.landingStudies") }} →
			</button>
		</div>
	</div>
</template>

<style scoped>
.sync-card {
	display: flex;
	align-items: center;
	gap: 16px;
	width: min(740px, 100%);
	margin: 26px auto 0;
	padding: 18px 20px;
	border: 1px solid #2e3e50;
	border-radius: 16px;
	background:
		radial-gradient(420px 140px at 0% 50%, #8acbff12, transparent),
		linear-gradient(135deg, #171e27, #141a22);
	box-shadow: 0 10px 30px #0003;
	text-align: left;
}

.sync-mark {
	display: grid;
	place-items: center;
	width: 50px;
	height: 50px;
	flex: none;
	border: 1px solid #39536d;
	border-radius: 14px;
	background: #202c3a;
	color: var(--accent);
	box-shadow: inset 0 1px 0 #ffffff10;
}

.sync-copy {
	flex: 1;
	min-width: 180px;
}

.sync-copy strong {
	display: block;
	margin-bottom: 4px;
	font-size: 15px;
	font-weight: 650;
	letter-spacing: -0.15px;
}

.sync-copy p {
	margin: 0;
	color: var(--muted);
	font-size: 12.5px;
	line-height: 1.5;
}

.sync-actions {
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: 8px;
	flex: none;
}

.sync-signin,
.sync-browse {
	gap: 10px;
	min-height: 42px;
	white-space: nowrap;
}

.link-browse {
	padding: 0;
	border: 0;
	border-bottom: 1px solid transparent;
	background: transparent;
	color: var(--accent);
	font-size: 12px;
}

.link-browse:hover {
	border-color: currentColor;
}

.signed-user {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	color: var(--muted);
	font-size: 12px;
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

.status-dot.offline {
	background: #e6b86a;
}

@media (max-width: 680px) {
	.sync-card {
		flex-wrap: wrap;
		padding: 16px;
	}

	.sync-copy {
		min-width: calc(100% - 68px);
	}

	.sync-actions {
		align-items: stretch;
		width: 100%;
	}

	.sync-signin,
	.sync-browse {
		width: 100%;
	}
}
</style>
