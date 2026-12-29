import { computed, ref } from "vue";

import { emptyMirror, loadStoredSync, saveStoredSync, clearStoredSync } from "../lib/sync-storage";
import type { AuthSession, SyncMirror, SyncUser } from "../lib/sync-types";

export function useCloudSession() {
	const stored = loadStoredSync();
	const sessionToken = ref<string>(stored?.sessionToken ?? "");
	const expiresAt = ref<number>(stored?.sessionExpiresAt ?? 0);
	const user = ref<SyncUser | null>(stored?.user ?? null);
	const mirror = ref<SyncMirror>(
		stored
			? {
					cursor: stored.cursor,
					syncedProgress: stored.syncedProgress,
					syncedStudies: stored.syncedStudies,
				}
			: emptyMirror()
	);
	const signedIn = computed(() => sessionToken.value !== "" && user.value !== null);

	function persist(token = sessionToken.value, ttl = expiresAt.value) {
		if (!user.value) return;
		saveStoredSync({
			version: 1,
			user: user.value,
			sessionToken: token,
			sessionExpiresAt: ttl,
			cursor: mirror.value.cursor,
			syncedProgress: mirror.value.syncedProgress,
			syncedStudies: mirror.value.syncedStudies,
		});
	}

	function adoptSession(session: AuthSession) {
		const sameAccount = user.value?.id === session.user.id;
		sessionToken.value = session.token;
		expiresAt.value = session.expiresAt;
		user.value = session.user;
		mirror.value = sameAccount ? mirror.value : emptyMirror();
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
		sessionToken.value = "";
		expiresAt.value = 0;
		user.value = null;
		mirror.value = emptyMirror();
		clearStoredSync();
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
