import { createApp } from "vue";

import "chessground/assets/chessground.base.css";
import "chessground/assets/chessground.brown.css";
import "chessground/assets/chessground.cburnett.css";
import "./style.css";

import App from "./App.vue";
import { i18n } from "./i18n";
import { router } from "./router";

const app = createApp(App).use(i18n).use(router);

await router.isReady();
document.documentElement.lang = i18n.global.locale.value;
app.mount("#app");
