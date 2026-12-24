import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { withoutStudyProgress } from "../lib/progress-reset";
import type { PersistedState, Study } from "../lib/types";

export function useStudyRemoval({
	state,
	studies,
	study,
	activeStudyId,
	selectedChapterId,
	showImport,
}: {
	state: Ref<PersistedState>;
	studies: ComputedRef<Study[]>;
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

		state.value.studies = studies.value.filter((item) => item.id !== removedId);
		state.value.progress = withoutStudyProgress({
			progress: state.value.progress,
			studyId: removedId,
		});
		activeStudyId.value = state.value.studies[0]?.id ?? "";
		selectedChapterId.value = state.value.studies[0]?.chapters[0]?.id ?? "";
		showImport.value = false;
	}

	return { removeStudy };
}
