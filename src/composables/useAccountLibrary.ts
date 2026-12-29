import { computed } from "vue";
import type { Ref } from "vue";

import { i18n } from "../i18n";
import { mergeGuestSnapshot } from "../lib/merge-guest";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import {
	switchUserContext,
	loadStateForUser,
	commitLocalEdit,
	commitSyncState,
	saveStateForUser,
	activeUserId,
} from "../lib/user-storage";
import { useAccountSync } from "./useAccountSync";

export function useAccountLibrary(options: {
	reconcileSelection: () => void;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
	disconnectLichess: () => void;
}) {
	const account = useAccountSync({
		reconcileSelection: options.reconcileSelection,
		lichessAccessToken: options.lichessAccessToken,
		connectLichess: options.connectLichess,
		switchLocalUser,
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
		switchUserContext(nextUserId);
		options.reconcileSelection();
	}

	function signOutAccount() {
		account.signOut();
		options.disconnectLichess();
	}

	return {
		accountUser: account.accountUser,
		lichessUsername: computed(() =>
			account.signedIn.value ? account.accountUser.value?.username : undefined
		),
		signedIn: account.signedIn,
		syncStatus: account.syncStatus,
		lastSyncedAt: account.lastSyncedAt,
		accountError: account.accountError,
		signInToSync: account.signIn,
		signOutAccount,
		syncProgressNow: account.syncNow,
	};
}
