import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { removeLocalStudy } from "../lib/study-edits";
import type { PersistedState, Study } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

export function useStudyRemoval({
	state,
	study,
	activeStudyId,
	selectedChapterId,
	showImport,
}: {
	state: Ref<PersistedState>;
	study: ComputedRef<Study | null>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	showImport: Ref<boolean>;
}) {
	function removeStudy() {
		const activeStudy = study.value;
		if (!activeStudy) return;

		const message = i18n.global.t("study.removeConfirm", { title: activeStudy.title });
		if (!window.confirm(message)) return;
		const removedId = activeStudy.id;

		state.value = commitLocalEdit({
			edit: ({ state: s, outbox }) =>
				removeLocalStudy({ state: s, outbox, studyId: removedId }),
		});
		activeStudyId.value = state.value.studies[0]?.id ?? "";
		selectedChapterId.value = state.value.studies[0]?.chapters[0]?.id ?? "";
		showImport.value = false;
	}

	return { removeStudy };
}
