import { createApp } from "vue";

import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "@dragunovartem99/vue-chessground/style.css";
import "./style.css";

import App from "./App.vue";
import { i18n } from "./i18n";
import { prepareUserStorage } from "./lib/init-storage";
import { installPreloadRecovery } from "./lib/preload-recovery";
import { flushLocalPersistence } from "./lib/storage-persistence";
import { router } from "./router";

installPreloadRecovery({
	target: window,
	storage: sessionStorage,
	reload: () => window.location.reload(),
});

const app = createApp(App).use(i18n).use(router);

await Promise.all([router.isReady(), prepareUserStorage()]);
document.documentElement.lang = i18n.global.locale.value;
app.mount("#app");

function flushOnHide() {
	void flushLocalPersistence().catch((err: unknown) => {
		console.error("Failed to flush IndexedDB writes", err);
	});
}

window.addEventListener("pagehide", flushOnHide);
document.addEventListener("visibilitychange", () => {
	if (document.visibilityState === "hidden") flushOnHide();
});
