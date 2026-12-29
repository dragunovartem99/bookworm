import { ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { fetchStudy, parseStudyReference } from "../lib/study";
import { upsertLocalStudies } from "../lib/study-edits";
import type { BoardColor, PersistedState, Study } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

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

			commitLocalEdit({
				edit: ({ state: s, outbox }) =>
					upsertLocalStudies({ state: s, outbox, incoming: [imported] }),
			});
			const merged = state.value.studies.find((item) => item.id === imported.id) ?? imported;
			activeStudyId.value = merged.id;
			selectedChapterId.value =
				merged.chapters.find((item) => item.id === reference.chapterId)?.id ??
				merged.chapters[0]?.id ??
				"";
			selectedColor.value = merged.color ?? "white";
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
