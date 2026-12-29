import type { ComputedRef } from "vue";

import { i18n } from "../i18n";
import { resetLocalProgress } from "../lib/local-edits";
import type { Chapter, Study } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

export function useProgressReset({
	study,
	currentChapter,
}: {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
}) {
	function resetChapterProgress(): boolean {
		const current = currentChapter.value;
		const activeStudy = study.value;
		if (!current || !activeStudy) return false;

		const title = current.title;
		const message = i18n.global.t("study.resetChapterConfirm", { title });
		if (!window.confirm(message)) return false;

		commitLocalEdit({
			edit: ({ state: s, outbox }) =>
				resetLocalProgress({
					state: s,
					outbox,
					studyId: activeStudy.id,
					chapterId: current.id,
				}),
		});
		return true;
	}

	function resetStudyProgress(): boolean {
		const activeStudy = study.value;
		if (!activeStudy) return false;

		const message = i18n.global.t("study.resetStudyConfirm", { title: activeStudy.title });
		if (!window.confirm(message)) return false;

		commitLocalEdit({
			edit: ({ state: s, outbox }) =>
				resetLocalProgress({ state: s, outbox, studyId: activeStudy.id }),
		});
		return true;
	}

	return { resetChapterProgress, resetStudyProgress };
}
