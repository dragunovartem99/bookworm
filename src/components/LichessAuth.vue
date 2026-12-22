<script setup lang="ts">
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
				title="Private study import and sync are enabled for this tab"
			>
				<span aria-hidden="true" /> Lichess connected
			</span>
			<button
				class="lichess-auth-button disconnect"
				type="button"
				@click="emit('disconnect')"
			>
				Disconnect
			</button>
		</template>
		<template v-else>
			<span>Private study?</span>
			<button
				class="lichess-auth-button"
				type="button"
				:disabled="connecting"
				@click="emit('connect')"
			>
				{{ connecting ? "Connecting…" : "Connect Lichess" }}
				<span
					v-if="!connecting"
					aria-hidden="true"
					>↗</span
				>
			</button>
		</template>
	</div>
</template>
