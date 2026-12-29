import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";

import type { PersistedState, Study } from "../lib/types";
import { useAccountSync } from "./useAccountSync";
import { useStudyPicker } from "./useStudyPicker";

export function useCloudLibrary(options: {
	state: Ref<PersistedState>;
	studies: ComputedRef<Study[]>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
	disconnectLichess: () => void;
}) {
	const account = useAccountSync({
		state: options.state,
		activeStudyId: options.activeStudyId,
		selectedChapterId: options.selectedChapterId,
		lichessAccessToken: options.lichessAccessToken,
		connectLichess: options.connectLichess,
	});
	const picker = useStudyPicker({
		state: options.state,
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

	function signOutAccount() {
		account.signOut();
		options.disconnectLichess();
	}

	return {
		accountUser: account.accountUser,
		signedIn: account.signedIn,
		syncStatus: account.syncStatus,
		accountError: account.accountError,
		signInToSync: account.signIn,
		signOutAccount,
		syncProgressNow: account.syncNow,
		picker,
	};
}
