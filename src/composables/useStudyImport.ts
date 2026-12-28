import { ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { mergeStudies } from "../lib/merge";
import { withoutOrphanedStudyProgress } from "../lib/progress-reset";
import { fetchStudy, parseStudyReference } from "../lib/study";
import type { BoardColor, PersistedState, Study } from "../lib/types";

export function useStudyImport({
	state,
	studies,
	activeStudyId,
	selectedChapterId,
	selectedColor,
	studyUrl,
	lichessAccessToken,
	showImport,
	error,
}: {
	state: Ref<PersistedState>;
	studies: ComputedRef<Study[]>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	selectedColor: Ref<BoardColor>;
	studyUrl: Ref<string>;
	lichessAccessToken: Ref<string>;
	showImport: Ref<boolean>;
	error: Ref<string>;
}) {
	const isImporting = ref(false);

	async function importStudy() {
		if (!studyUrl.value.trim() || isImporting.value) return;
		isImporting.value = true;
		error.value = "";

		try {
			const reference = parseStudyReference(studyUrl.value);
			const imported = await fetchStudy({
				input: studyUrl.value,
				accessToken: lichessAccessToken.value || undefined,
			});
			const previous = studies.value.find((item) => item.id === imported.id);

			if (previous && !window.confirm(i18n.global.t("study.reimportConfirm"))) return;

			const merged = previous ? mergeStudies({ previous, incoming: imported }) : imported;
			state.value.studies = previous
				? studies.value.map((item) => (item.id === merged.id ? merged : item))
				: [...studies.value, merged];
			state.value.progress = withoutOrphanedStudyProgress({
				progress: state.value.progress,
				study: merged,
			});
			activeStudyId.value = merged.id;
			selectedChapterId.value =
				merged.chapters.find((item) => item.id === reference.chapterId)?.id ??
				merged.chapters[0]?.id ??
				"";
			selectedColor.value = "white";
			showImport.value = false;
			studyUrl.value = "";
		} catch (caught) {
			error.value =
				caught instanceof TypeError
					? i18n.global.t("errors.networkError")
					: caught instanceof Error
						? caught.message
						: i18n.global.t("errors.importFailed");
		} finally {
			isImporting.value = false;
		}
	}

	return { isImporting, importStudy };
}
