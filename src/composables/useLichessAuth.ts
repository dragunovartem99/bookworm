import { ref } from "vue";
import type { Ref } from "vue";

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
	const lichessAccessToken = ref(getLichessAccessToken());
	const isConnectingLichess = ref(false);

	async function connectLichess() {
		if (isConnectingLichess.value) return;
		isConnectingLichess.value = true;
		error.value = "";

		try {
			await startLichessLogin({ studyUrl: studyUrl.value, showImport: showImport.value });
		} catch (caught) {
			error.value =
				caught instanceof Error ? caught.message : "Couldn’t start Lichess sign-in";
			isConnectingLichess.value = false;
		}
	}

	function disconnectLichess() {
		clearLichessAuth();
		lichessAccessToken.value = "";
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
				caught instanceof Error ? caught.message : "Couldn’t complete Lichess sign-in";
		} finally {
			isConnectingLichess.value = false;
		}
	}

	void restoreLichessLogin();

	return {
		lichessAccessToken,
		isConnectingLichess,
		connectLichess,
		disconnectLichess,
	};
}
