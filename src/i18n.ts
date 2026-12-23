import { createI18n } from "vue-i18n";

import { defaultLocale, isLocale, messages } from "./locales";
import type { Locale } from "./locales";

const STORAGE_KEY = "bookworm:locale";

function storedLocale(): string | null {
	try {
		return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
	} catch {
		return null;
	}
}

// Remembered choice first, then the browser's preference, then English.
export function detectLocale(): Locale {
	const stored = storedLocale();
	if (isLocale(stored)) return stored;

	for (const language of globalThis.navigator?.languages ?? []) {
		const code = language.split("-")[0];
		if (isLocale(code)) return code;
	}

	return defaultLocale;
}

export function rememberLocale(locale: Locale): void {
	try {
		globalThis.localStorage?.setItem(STORAGE_KEY, locale);
	} catch {
		// Private browsing or disabled storage: keep the choice for this session only.
	}
}

export const i18n = createI18n({
	legacy: false,
	locale: detectLocale(),
	fallbackLocale: defaultLocale,
	messages,
});

export function setLocale(locale: Locale): void {
	i18n.global.locale.value = locale;
	rememberLocale(locale);

	if (typeof document !== "undefined") document.documentElement.lang = locale;
}
