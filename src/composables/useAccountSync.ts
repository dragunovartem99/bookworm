import { computed, watch } from "vue";
import type { Ref } from "vue";

import { useAccountAuth } from "./useAccountAuth";
import { useCloudSession } from "./useCloudSession";
import { useProgressSync } from "./useProgressSync";
import { useSyncWake } from "./useSyncWake";

export function useAccountSync(options: {
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
	switchLocalUser: (nextUserId: string | null) => void;
}) {
	const cloud = useCloudSession();
	const sync = useProgressSync({
		userId: computed(() => cloud.user.value?.id ?? null),
		sessionToken: cloud.sessionToken,
		cursor: cloud.cursor,
		epoch: cloud.epoch,
		pendingStudies: cloud.pendingStudies,
		accessToken: options.lichessAccessToken,
		activeStudyId: options.activeStudyId,
		selectedChapterId: options.selectedChapterId,
		onPersistMeta: cloud.persistMeta,
		onUnauthorized: cloud.invalidateToken,
	});
	const auth = useAccountAuth({
		cloud,
		lichessAccessToken: options.lichessAccessToken,
		connectLichess: options.connectLichess,
		switchLocalUser: options.switchLocalUser,
		syncNow: sync.syncNow,
	});

	watch(
		options.lichessAccessToken,
		(token) => {
			if (token && !cloud.sessionToken.value) void auth.signIn();
		},
		{ immediate: true }
	);
	void auth.restoreCloudAccess();
	useSyncWake(cloud.signedIn, () => void sync.syncNow());

	return {
		accountUser: cloud.user,
		signedIn: cloud.signedIn,
		syncStatus: sync.status,
		lastSyncedAt: sync.lastSyncedAt,
		accountError: computed(() => sync.error.value || auth.accountError.value),
		signIn: auth.signIn,
		signOut: auth.signOut,
		syncNow: () => sync.syncNow(),
	};
}
