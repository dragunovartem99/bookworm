import { afterEach, describe, expect, it, vi } from "vitest";

import { detectLocale, i18n, setLocale } from "./i18n";

function stubEnvironment({ stored, languages }: { stored?: string; languages?: string[] }) {
	const values = new Map<string, string>();
	if (stored !== undefined) values.set("bookworm:locale", stored);

	vi.stubGlobal("localStorage", {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
	});
	vi.stubGlobal("navigator", { languages: languages ?? [] });

	return values;
}

afterEach(() => {
	vi.unstubAllGlobals();
	setLocale("en");
});

describe("detectLocale", () => {
	it("prefers a remembered choice over the browser's preference", () => {
		stubEnvironment({ stored: "ru", languages: ["en-US"] });

		expect(detectLocale()).toBe("ru");
	});

	it("falls back to the browser's preference, ignoring the region", () => {
		stubEnvironment({ languages: ["ru-RU", "en-US"] });

		expect(detectLocale()).toBe("ru");
	});

	it("skips browser languages it has no strings for", () => {
		stubEnvironment({ languages: ["de-DE", "ru"] });

		expect(detectLocale()).toBe("ru");
	});

	it("falls back to English when nothing matches", () => {
		stubEnvironment({ stored: "de", languages: ["de-DE"] });

		expect(detectLocale()).toBe("en");
	});
});

describe("setLocale", () => {
	it("updates translations and remembers the choice", () => {
		const values = stubEnvironment({ languages: ["en-US"] });

		setLocale("ru");
		expect(i18n.global.t("study.white")).toBe("Белых");
		expect(values.get("bookworm:locale")).toBe("ru");
	});
});
