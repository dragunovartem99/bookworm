import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";

import type { PersistedState, Study } from "../lib/types";
import { switchUserContext } from "../lib/user-storage";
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
		switchLocalUser,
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

	function switchLocalUser(nextUserId: string | null) {
		options.state.value = switchUserContext({
			nextUserId,
			currentState: options.state.value,
		});
		const nextState = options.state.value;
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
		accountError: account.accountError,
		signInToSync: account.signIn,
		signOutAccount,
		syncProgressNow: account.syncNow,
		picker,
	};
}
