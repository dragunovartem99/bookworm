import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { mergeGuestSnapshot } from "../lib/merge-guest";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import type { Study } from "../lib/types";
import {
	switchUserContext,
	loadStateForUser,
	commitLocalEdit,
	commitSyncState,
	saveStateForUser,
	activeUserId,
} from "../lib/user-storage";
import { useAccountSync } from "./useAccountSync";
import { useStudyPicker } from "./useStudyPicker";

export function useCloudLibrary(options: {
	studies: ComputedRef<Study[]>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
	disconnectLichess: () => void;
}) {
	const account = useAccountSync({
		activeStudyId: options.activeStudyId,
		selectedChapterId: options.selectedChapterId,
		lichessAccessToken: options.lichessAccessToken,
		connectLichess: options.connectLichess,
		switchLocalUser,
	});
	const picker = useStudyPicker({
		studies: options.studies,
		activeStudyId: options.activeStudyId,
		selectedChapterId: options.selectedChapterId,
		lichessAccessToken: options.lichessAccessToken,
		username: computed(() =>
			account.signedIn.value ? account.accountUser.value?.username : undefined
		),
		connectLichess: options.connectLichess,
		syncNow: account.syncNow,
	});

	function switchLocalUser(nextUserId: string | null) {
		if (activeUserId() === null && nextUserId !== null) {
			const guest = loadStateForUser(null);
			if (guest.studies.length > 0 || Object.keys(guest.progress).length > 0) {
				const message = i18n.global.t("sync.mergeGuestConfirm", {
					count: guest.studies.length,
				});
				if (window.confirm(message)) {
					commitLocalEdit({
						userId: nextUserId,
						edit: ({ state, outbox }) =>
							mergeGuestSnapshot({
								guest: { state: guest },
								account: { state, outbox },
							}),
					});
					// Consume the active guest folder once. Keep a local backup record,
					// but never merge it into this account again.
					saveStateForUser(guest, `guest-backup:${Date.now()}`);
					commitSyncState(null, { state: emptyState(), outbox: emptyOutbox() });
				}
			}
		}
		const nextState = switchUserContext(nextUserId);
		const nextStudy =
			nextState.studies.find((s) => s.id === nextState.activeStudyId) ?? nextState.studies[0];
		options.activeStudyId.value = nextStudy?.id ?? "";
		options.selectedChapterId.value =
			nextStudy?.chapters.find((c) => c.id === nextState.preferences.chapterId)?.id ??
			nextStudy?.chapters[0]?.id ??
			"";
	}

	function signOutAccount() {
		account.signOut();
		options.disconnectLichess();
	}

	return {
		accountUser: account.accountUser,
		signedIn: account.signedIn,
		syncStatus: account.syncStatus,
		lastSyncedAt: account.lastSyncedAt,
		accountError: account.accountError,
		signInToSync: account.signIn,
		signOutAccount,
		syncProgressNow: account.syncNow,
		picker,
	};
}
