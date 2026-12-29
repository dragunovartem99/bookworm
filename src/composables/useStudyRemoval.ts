import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { removeLocalStudy } from "../lib/study-edits";
import type { Study } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

export function useStudyRemoval({
	study,
	showImport,
	reconcileSelection,
}: {
	study: ComputedRef<Study | null>;
	showImport: Ref<boolean>;
	reconcileSelection: () => void;
}) {
	function removeStudy() {
		const activeStudy = study.value;
		if (!activeStudy) return;

		const message = i18n.global.t("study.removeConfirm", { title: activeStudy.title });
		if (!window.confirm(message)) return;
		const removedId = activeStudy.id;

		commitLocalEdit({
			edit: ({ state: s, outbox }) =>
				removeLocalStudy({ state: s, outbox, studyId: removedId }),
		});
		reconcileSelection();
		showImport.value = false;
	}

	return { removeStudy };
}
