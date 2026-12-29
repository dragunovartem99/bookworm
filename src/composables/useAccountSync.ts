import { onScopeDispose, ref, watch } from "vue";
import type { Ref } from "vue";

import { i18n } from "../i18n";
import { createSessionWithLichess, fetchServerLichessToken } from "../lib/sync-api";
import type { PersistedState } from "../lib/types";
import { useCloudSession } from "./useCloudSession";
import { useProgressSync } from "./useProgressSync";

export function useAccountSync(options: {
	state: Ref<PersistedState>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
}) {
	const cloud = useCloudSession();
	const accountError = ref<string>("");
	const sync = useProgressSync({
		state: options.state,
		sessionToken: cloud.sessionToken,
		mirror: cloud.mirror,
		accessToken: options.lichessAccessToken,
		activeStudyId: options.activeStudyId,
		selectedChapterId: options.selectedChapterId,
		onMirror: cloud.updateMirror,
		onUnauthorized: cloud.invalidateToken,
	});

	let exchanging = false;

	async function exchangeToken(accessToken: string) {
		if (exchanging || cloud.sessionToken.value || !accessToken) return;
		exchanging = true;
		accountError.value = "";

		try {
			const session = await createSessionWithLichess({ lichessToken: accessToken });
			cloud.adoptSession(session);
			void sync.syncNow({ retryMissing: true });
		} catch (caught) {
			accountError.value =
				caught instanceof Error ? caught.message : i18n.global.t("errors.syncLoginFailed");
		} finally {
			exchanging = false;
		}
	}

	async function restoreCloudAccess() {
		if (!cloud.signedIn.value) return;
		if (!options.lichessAccessToken.value) {
			try {
				options.lichessAccessToken.value = await fetchServerLichessToken({
					sessionToken: cloud.sessionToken.value,
				});
			} catch {
				// Public studies still sync; user can reconnect Lichess for private ones.
			}
		}
		void sync.syncNow();
	}

	async function signIn() {
		accountError.value = "";
		if (cloud.sessionToken.value) return sync.syncNow({ retryMissing: true });
		if (options.lichessAccessToken.value) {
			await exchangeToken(options.lichessAccessToken.value);
			return;
		}
		await options.connectLichess();
	}

	function signOut() {
		cloud.signOut();
		accountError.value = "";
	}

	watch(
		options.lichessAccessToken,
		(token) => {
			if (token && !cloud.sessionToken.value) void exchangeToken(token);
		},
		{ immediate: true }
	);
	watch(options.state, () => sync.scheduleSync(), { deep: true, flush: "sync" });

	void restoreCloudAccess();
	const onWake = () => {
		if (document.visibilityState === "visible" && cloud.signedIn.value) void sync.syncNow();
	};
	document.addEventListener("visibilitychange", onWake);
	window.addEventListener("online", onWake);
	onScopeDispose(() => {
		document.removeEventListener("visibilitychange", onWake);
		window.removeEventListener("online", onWake);
	});

	return {
		accountUser: cloud.user,
		signedIn: cloud.signedIn,
		syncStatus: sync.status,
		lastSyncedAt: sync.lastSyncedAt,
		accountError,
		signIn,
		signOut,
		syncNow: () => sync.syncNow({ retryMissing: true }),
	};
}
