<script setup lang="ts">
import { useI18n } from "vue-i18n";

import type { SyncStatus } from "../composables/useProgressSync";
import LandingSyncCard from "./LandingSyncCard.vue";

defineProps<{
	studyUrl: string;
	isImporting: boolean;
	error: string;
	signedIn: boolean;
	username: string;
	status: SyncStatus;
	connecting: boolean;
}>();

const emit = defineEmits<{
	"update:studyUrl": [value: string];
	"import": [];
	"signIn": [];
	"browse": [];
}>();

const { t } = useI18n();

function onInput(event: Event) {
	emit("update:studyUrl", (event.target as HTMLInputElement).value);
}
</script>

<template>
	<main class="landing">
		<section class="hero">
			<h1>{{ t("hero.titleTop") }}<br /><em>{{ t("hero.titleAccent") }}</em></h1>
			<p class="hero-copy">
				{{ t("hero.copy") }}
			</p>

			<form
				class="import-form"
				@submit.prevent="emit('import')"
			>
				<label for="study-url">{{ t("import.label") }}</label>
				<div class="import-row">
					<input
						id="study-url"
						:value="studyUrl"
						type="text"
						placeholder="https://lichess.org/study/…"
						autocomplete="off"
						spellcheck="false"
						required
						@input="onInput"
					/>
					<button
						class="primary-button"
						type="submit"
						:disabled="isImporting"
					>
						{{ isImporting ? t("import.importing") : t("import.submit") }}
					</button>
				</div>
				<p class="form-hint">
					{{ t("import.hint") }}
				</p>
				<p
					v-if="error"
					class="error-message"
					role="alert"
				>
					{{ error }}
				</p>
			</form>

			<LandingSyncCard
				:signed-in="signedIn"
				:username="username"
				:status="status"
				:connecting="connecting"
				@sign-in="emit('signIn')"
				@browse="emit('browse')"
			/>
		</section>

		<ol
			class="landing-steps"
			:aria-label="t('hero.stepsLabel')"
			role="list"
		>
			<li>
				<span aria-hidden="true">01</span>
				<div>
					<h2>{{ t("hero.steps.open.title") }}</h2>
					<p>{{ t("hero.steps.open.text") }}</p>
				</div>
			</li>
			<li>
				<span aria-hidden="true">02</span>
				<div>
					<h2>{{ t("hero.steps.play.title") }}</h2>
					<p>{{ t("hero.steps.play.text") }}</p>
				</div>
			</li>
			<li>
				<span aria-hidden="true">03</span>
				<div>
					<h2>{{ t("hero.steps.stick.title") }}</h2>
					<p>{{ t("hero.steps.stick.text") }}</p>
				</div>
			</li>
		</ol>
	</main>
</template>
