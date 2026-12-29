import { ref, watch } from "vue";
import type { Ref } from "vue";

import { i18n } from "../i18n";
import { createSessionWithLichess, fetchServerLichessToken } from "../lib/sync-api";
import type { PersistedState } from "../lib/types";
import { setLichessTokenOwner } from "../lib/user-storage";
import { useCloudSession } from "./useCloudSession";
import { useProgressSync } from "./useProgressSync";
import { useSyncWake } from "./useSyncWake";

export function useAccountSync(options: {
	state: Ref<PersistedState>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
	switchLocalUser: (nextUserId: string | null) => void;
}) {
	const cloud = useCloudSession();
	const accountError = ref<string>("");
	const sync = useProgressSync({
		state: options.state,
		sessionToken: cloud.sessionToken,
		cursor: cloud.cursor,
		epoch: cloud.epoch,
		pendingStudyIds: cloud.pendingStudyIds,
		accessToken: options.lichessAccessToken,
		activeStudyId: options.activeStudyId,
		selectedChapterId: options.selectedChapterId,
		onPersistMeta: cloud.persistMeta,
		onUnauthorized: cloud.invalidateToken,
	});

	let exchanging = false;

	async function exchangeToken(accessToken: string) {
		if (exchanging || cloud.sessionToken.value || !accessToken) return;
		exchanging = true;
		accountError.value = "";

		try {
			const session = await createSessionWithLichess({ lichessToken: accessToken });
			// Switch folders BEFORE adopting the session, so the old user's state
			// is saved into the old user's folder and never mixed into the new one.
			options.switchLocalUser(session.user.id);
			cloud.adoptSession(session);
			options.lichessAccessToken.value = accessToken;
			setLichessTokenOwner(session.user.id);
			void sync.syncNow();
		} catch (caught) {
			accountError.value =
				caught instanceof Error ? caught.message : i18n.global.t("errors.syncLoginFailed");
		} finally {
			exchanging = false;
		}
	}

	async function restoreCloudAccess() {
		if (!cloud.signedIn.value || !cloud.user.value) return;
		setLichessTokenOwner(cloud.user.value.id);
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
		if (cloud.sessionToken.value) return sync.syncNow();
		if (options.lichessAccessToken.value) {
			await exchangeToken(options.lichessAccessToken.value);
			return;
		}
		await options.connectLichess();
	}

	function signOut() {
		cloud.signOut();
		options.switchLocalUser(null);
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
	useSyncWake(cloud.signedIn, () => void sync.syncNow());

	return {
		accountUser: cloud.user,
		signedIn: cloud.signedIn,
		syncStatus: sync.status,
		lastSyncedAt: sync.lastSyncedAt,
		accountError,
		signIn,
		signOut,
		syncNow: () => sync.syncNow(),
	};
}
