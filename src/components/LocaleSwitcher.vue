<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";

import { locales } from "../locales";

const route = useRoute();
const { t } = useI18n();

// Same page, other language: swap the locale segment and keep everything after it.
const links = computed(() =>
	locales.map((locale) => ({
		locale,
		to: { name: "trainer", params: { ...route.params, locale } },
	}))
);
</script>

<template>
	<nav
		class="locale-switch"
		:aria-label="t('locale.label')"
	>
		<RouterLink
			v-for="link in links"
			:key="link.locale"
			:to="link.to"
			:aria-label="t(`locale.${link.locale}`)"
			:title="t(`locale.${link.locale}`)"
		>
			{{ link.locale.toUpperCase() }}
		</RouterLink>
	</nav>
</template>

<style scoped>
.locale-switch {
	display: inline-flex;
	gap: 2px;
	padding: 3px;
	border: 1px solid var(--line);
	border-radius: 999px;
	background: var(--surface);
}

.locale-switch a {
	padding: 4px 10px;
	border-radius: 999px;
	color: var(--muted);
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.6px;
	line-height: 1.4;
	text-decoration: none;
	transition:
		background 0.15s ease,
		color 0.15s ease;
}

.locale-switch a:hover {
	color: var(--text);
}

.locale-switch a.router-link-exact-active {
	background: var(--surface-raised);
	color: var(--accent);
}
</style>
