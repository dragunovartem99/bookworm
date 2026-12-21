import { ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import { mergeStudies } from "../lib/merge";
import { fetchStudy, parseStudyReference } from "../lib/study";
import type { BoardColor, PersistedState, Study } from "../lib/types";

export function useStudyImport({
	state,
	studies,
	activeStudyId,
	selectedChapterId,
	selectedColor,
	studyUrl,
	showImport,
	error,
}: {
	state: Ref<PersistedState>;
	studies: ComputedRef<Study[]>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	selectedColor: Ref<BoardColor>;
	studyUrl: Ref<string>;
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
			const imported = await fetchStudy(studyUrl.value);
			const previous = studies.value.find((item) => item.id === imported.id);

			if (
				previous &&
				!window.confirm(
					"This study is already in your library. Import the latest version and keep your progress?"
				)
			)
				return;

			const merged = previous ? mergeStudies({ previous, incoming: imported }) : imported;
			state.value.studies = previous
				? studies.value.map((item) => (item.id === merged.id ? merged : item))
				: [...studies.value, merged];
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
					? "Couldn’t reach Lichess. Check your connection and make sure the study is public."
					: caught instanceof Error
						? caught.message
						: "Couldn’t import this study.";
		} finally {
			isImporting.value = false;
		}
	}

	return { isImporting, importStudy };
}
