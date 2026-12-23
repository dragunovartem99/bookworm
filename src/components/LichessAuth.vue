<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { t } = useI18n();

defineProps<{
	connected: boolean;
	connecting: boolean;
}>();

const emit = defineEmits<{
	connect: [];
	disconnect: [];
}>();
</script>

<template>
	<div class="lichess-auth">
		<template v-if="connected">
			<span
				class="lichess-connection"
				:title="t('auth.connectedTitle')"
			>
				<span aria-hidden="true" /> {{ t("auth.connected") }}
			</span>
			<button
				class="lichess-auth-button disconnect"
				type="button"
				@click="emit('disconnect')"
			>
				{{ t("auth.disconnect") }}
			</button>
		</template>
		<template v-else>
			<span>{{ t("auth.privatePrompt") }}</span>
			<button
				class="lichess-auth-button"
				type="button"
				:disabled="connecting"
				@click="emit('connect')"
			>
				{{ connecting ? t("auth.connecting") : t("auth.connect") }}
				<span
					v-if="!connecting"
					aria-hidden="true"
					>↗</span
				>
			</button>
		</template>
	</div>
</template>
