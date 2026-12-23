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
	// `<piece>` is chessground's own tag: the promotion picker draws its pieces with chessground's
	// cburnett styles, and Vue must not look for a component of that name.
	plugins: [
		vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === "piece" } } }),
		localeShell(),
	],
	// Maia's worker loads `onnxruntime-web` lazily; ES output lets that stay a separate chunk.
	worker: { format: "es" },
	// The runtime finds its .wasm beside its own script, so it must not be pre-bundled into
	// node_modules/.vite/deps where no .wasm sits beside it.
	optimizeDeps: { exclude: ["onnxruntime-web"] },
});
