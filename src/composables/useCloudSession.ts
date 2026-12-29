import { computed, ref } from "vue";

import { loadStoredSync, saveStoredSync } from "../lib/sync-storage";
import type { AuthSession, RemoteStudy, StoredSync, SyncUser } from "../lib/sync-types";
import { activeUserId } from "../lib/user-storage";

function toStored(
	user: SyncUser,
	token: string,
	ttl: number,
	cursor: number,
	epoch?: string,
	pending?: RemoteStudy[]
): StoredSync {
	return {
		version: 3,
		user,
		sessionToken: token,
		sessionExpiresAt: ttl,
		cursor,
		...(epoch ? { epoch } : {}),
		...(pending && pending.length > 0 ? { pendingStudies: pending } : {}),
	};
}

export function useCloudSession() {
	const initialUserId = activeUserId();
	const stored = initialUserId ? loadStoredSync(initialUserId) : null;
	const sessionToken = ref<string>(stored?.sessionToken ?? "");
	const expiresAt = ref<number>(stored?.sessionExpiresAt ?? 0);
	const user = ref<SyncUser | null>(stored?.user ?? null);
	const cursor = ref<number>(stored?.cursor ?? 0);
	const epoch = ref<string | undefined>(stored?.epoch);
	const pendingStudies = ref<RemoteStudy[]>(stored?.pendingStudies ?? []);
	const signedIn = computed(() => sessionToken.value !== "" && user.value !== null);

	function persist(token = sessionToken.value, ttl = expiresAt.value) {
		if (user.value) {
			saveStoredSync(
				toStored(user.value, token, ttl, cursor.value, epoch.value, pendingStudies.value)
			);
		}
	}

	function adoptSession(session: AuthSession) {
		const sameAccount = user.value?.id === session.user.id;
		sessionToken.value = session.token;
		expiresAt.value = session.expiresAt;
		user.value = session.user;
		if (!sameAccount) {
			const other = loadStoredSync(session.user.id);
			cursor.value = other?.cursor ?? 0;
			epoch.value = other?.epoch;
			pendingStudies.value = other?.pendingStudies ?? [];
		}
		persist();
	}

	function persistMeta(meta: { cursor: number; epoch?: string; pendingStudies: RemoteStudy[] }) {
		cursor.value = meta.cursor;
		epoch.value = meta.epoch;
		pendingStudies.value = [...meta.pendingStudies];
		persist();
	}

	function invalidateToken() {
		sessionToken.value = "";
		persist("", expiresAt.value);
	}

	function signOut() {
		// Keep account folder, outbox and cursor on disk; only drop the session token.
		persist("", 0);
		sessionToken.value = "";
		expiresAt.value = 0;
		user.value = null;
		cursor.value = 0;
		epoch.value = undefined;
		pendingStudies.value = [];
	}

	return {
		sessionToken,
		user,
		signedIn,
		cursor,
		epoch,
		pendingStudies,
		adoptSession,
		persistMeta,
		invalidateToken,
		signOut,
	};
}
