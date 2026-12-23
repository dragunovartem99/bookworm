import { copyFileSync } from "node:fs";
import { resolve } from "node:path";

import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

// GitHub Pages serves 404.html for unknown paths under /bookworm/ (such as /bookworm/ru/ on a
// reload), so the router shell needs to exist there as well.
const localeShell = (): Plugin => {
	let outDir = "";

	return {
		name: "locale-shell",
		apply: "build",
		configResolved(config) {
			outDir = resolve(config.root, config.build.outDir);
		},
		closeBundle() {
			copyFileSync(resolve(outDir, "index.html"), resolve(outDir, "404.html"));
		},
	};
};

export default defineConfig({
	base: "/bookworm/",
	plugins: [vue(), localeShell()],
});
