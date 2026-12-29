import { onScopeDispose, ref } from "vue";
import type { Ref } from "vue";

import { i18n } from "../i18n";
import {
	clearLichessAuth,
	finishLichessLogin,
	getLichessAccessToken,
	startLichessLogin,
} from "../lib/lichess-auth";

export function useLichessAuth({
	studyUrl,
	showImport,
	error,
}: {
	studyUrl: Ref<string>;
	showImport: Ref<boolean>;
	error: Ref<string>;
}) {
	const lichessAccessToken = ref<string>(getLichessAccessToken());
	const isConnectingLichess = ref<boolean>(false);
	let connectingStartedAt = 0;

	async function connectLichess() {
		if (isConnectingLichess.value) return;
		isConnectingLichess.value = true;
		connectingStartedAt = Date.now();
		error.value = "";

		try {
			await startLichessLogin({ studyUrl: studyUrl.value, showImport: showImport.value });
		} catch (caught) {
			error.value =
				caught instanceof Error
					? caught.message
					: i18n.global.t("errors.signInStartFailed");
			isConnectingLichess.value = false;
		}
	}

	function disconnectLichess() {
		clearLichessAuth();
		lichessAccessToken.value = "";
		isConnectingLichess.value = false;
		error.value = "";
	}

	async function restoreLichessLogin() {
		isConnectingLichess.value = true;
		try {
			const result = await finishLichessLogin();
			if (!result) return;

			lichessAccessToken.value = result.accessToken;
			studyUrl.value = result.studyUrl;
			showImport.value = result.showImport;
		} catch (caught) {
			error.value =
				caught instanceof Error
					? caught.message
					: i18n.global.t("errors.signInCompleteFailed");
		} finally {
			isConnectingLichess.value = false;
		}
	}

	// Bfcache restore (browser Back from Lichess OAuth) freezes the page without
	// running setup again: clear the connecting flag so buttons respond again.
	function resetStaleConnecting() {
		if (!isConnectingLichess.value) return;
		const params = new URLSearchParams(window.location.search);
		const hasCallback = params.has("code") || params.has("error");
		if (!hasCallback && (Date.now() - connectingStartedAt > 3000 || performance.now() < 50)) {
			isConnectingLichess.value = false;
		}
	}

	void restoreLichessLogin();
	window.addEventListener("pageshow", resetStaleConnecting);
	document.addEventListener("visibilitychange", resetStaleConnecting);
	onScopeDispose(() => {
		window.removeEventListener("pageshow", resetStaleConnecting);
		document.removeEventListener("visibilitychange", resetStaleConnecting);
	});

	return {
		lichessAccessToken,
		isConnectingLichess,
		connectLichess,
		disconnectLichess,
	};
}
