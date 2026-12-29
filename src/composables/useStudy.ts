import { computed, nextTick, ref } from "vue";

import { activeLibraryState } from "../lib/user-storage";
import { useLichessAuth } from "./useLichessAuth";
import { useProgressReset } from "./useProgressReset";
import { useStudyImport } from "./useStudyImport";
import { useStudyRemoval } from "./useStudyRemoval";
import { useStudySelection } from "./useStudySelection";
import { useStudySync } from "./useStudySync";

export function useStudy() {
	const state = activeLibraryState;
	const studies = computed(() => state.value.studies);
	const {
		activeStudyId,
		study,
		selectedChapterId,
		selectedColor,
		currentChapter,
		selectStudy,
		reconcileSelection,
	} = useStudySelection({ state, studies });
	const studyUrl = ref<string>("");
	const showImport = ref<boolean>(false);
	const error = ref<string>("");
	const importInput = ref<HTMLInputElement>();
	const { lichessAccessToken, isConnectingLichess, connectLichess, disconnectLichess } =
		useLichessAuth({ studyUrl, showImport, error });
	const { isImporting, importStudy } = useStudyImport({
		state,
		studies,
		selectStudy,
		studyUrl,
		lichessAccessToken,
		showImport,
		error,
	});
	const { isSyncing, syncStudy } = useStudySync({
		state,
		study,
		selectedChapterId,
		lichessAccessToken,
		error,
	});
	const { resetChapterProgress, resetStudyProgress } = useProgressReset({
		study,
		currentChapter,
	});
	const { removeStudy } = useStudyRemoval({
		study,
		showImport,
		reconcileSelection,
	});

	function openImport() {
		showImport.value = true;
		void nextTick(() => importInput.value?.focus());
	}

	function closeImport() {
		showImport.value = false;
		error.value = "";
	}

	return {
		state,
		studies,
		study,
		activeStudyId,
		studyUrl,
		lichessAccessToken,
		isConnectingLichess,
		connectLichess,
		disconnectLichess,
		currentChapter,
		selectedChapterId,
		selectedColor,
		isImporting,
		isSyncing,
		showImport,
		error,
		importInput,
		openImport,
		closeImport,
		importStudy,
		syncStudy,
		selectStudy,
		reconcileSelection,
		removeStudy,
		resetChapterProgress,
		resetStudyProgress,
	};
}
