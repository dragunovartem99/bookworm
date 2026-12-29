import { computed, ref } from "vue";

import { emptyMirror, loadStoredSync, saveStoredSync, storedToMirror } from "../lib/sync-storage";
import type { AuthSession, StoredSync, SyncMirror, SyncUser } from "../lib/sync-types";
import { activeUserId } from "../lib/user-storage";

function toStored(user: SyncUser, mirror: SyncMirror, token: string, ttl: number): StoredSync {
	return {
		version: 2,
		user,
		sessionToken: token,
		sessionExpiresAt: ttl,
		cursor: mirror.cursor,
		syncedProgress: mirror.syncedProgress,
		syncedStudies: mirror.syncedStudies,
		...(mirror.syncedStats ? { syncedStats: mirror.syncedStats } : {}),
		...(mirror.epoch ? { epoch: mirror.epoch } : {}),
	};
}

export function useCloudSession() {
	const initialUserId = activeUserId();
	const stored = initialUserId ? loadStoredSync(initialUserId) : null;
	const sessionToken = ref<string>(stored?.sessionToken ?? "");
	const expiresAt = ref<number>(stored?.sessionExpiresAt ?? 0);
	const user = ref<SyncUser | null>(stored?.user ?? null);
	const mirror = ref<SyncMirror>(storedToMirror(stored));
	const signedIn = computed(() => sessionToken.value !== "" && user.value !== null);

	function persist(token = sessionToken.value, ttl = expiresAt.value) {
		if (user.value) saveStoredSync(toStored(user.value, mirror.value, token, ttl));
	}
	function adoptSession(session: AuthSession) {
		const sameAccount = user.value?.id === session.user.id;
		sessionToken.value = session.token;
		expiresAt.value = session.expiresAt;
		user.value = session.user;
		mirror.value = sameAccount ? mirror.value : storedToMirror(loadStoredSync(session.user.id));
		persist();
	}
	function updateMirror(nextMirror: SyncMirror) {
		mirror.value = nextMirror;
		persist();
	}
	function invalidateToken() {
		sessionToken.value = "";
		persist("", expiresAt.value);
	}
	function signOut() {
		// Keep the account folder and sync mirror on disk; only drop this session token.
		persist("", 0);
		sessionToken.value = "";
		expiresAt.value = 0;
		user.value = null;
		mirror.value = emptyMirror();
	}

	return {
		sessionToken,
		user,
		mirror,
		signedIn,
		adoptSession,
		updateMirror,
		invalidateToken,
		signOut,
	};
}
