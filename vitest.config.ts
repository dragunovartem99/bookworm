import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		coverage: {
			include: ["src/lib/**/*.ts", "src/composables/**/*.ts"],
			exclude: ["src/lib/sync-test-*.ts"],
			reporter: ["text", "html"],
		},
	},
});
