import { createRouter, createWebHistory } from "vue-router";
import type { RouteRecordRaw } from "vue-router";

import { detectLocale, setLocale } from "./i18n";
import { isLocale, locales } from "./locales";

const routes: RouteRecordRaw[] = [
	{
		path: `/:locale(${locales.join("|")})/`,
		name: "trainer",
		component: () => import("./TrainerView.vue"),
	},
	// Unprefixed or unknown paths land on the remembered/browser locale's root.
	{
		path: "/:pathMatch(.*)*",
		redirect: () => `/${detectLocale()}/`,
	},
];

export const router = createRouter({
	history: createWebHistory(import.meta.env.BASE_URL),
	routes,
});

router.beforeEach((to) => {
	const { locale } = to.params;
	if (isLocale(locale)) setLocale(locale);
});
