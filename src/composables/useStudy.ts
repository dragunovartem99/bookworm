import { computed, ref, watch } from "vue";

import { prepareUserStorage } from "../lib/legacy-storage-migration";
import { loadCurrentState, saveCurrentState } from "../lib/user-storage";
import { useCloudLibrary } from "./useCloudLibrary";
import { useLichessAuth } from "./useLichessAuth";
import { useProgressReset } from "./useProgressReset";
import { useStudyImport } from "./useStudyImport";
import { useStudyRemoval } from "./useStudyRemoval";
import { useStudySelection } from "./useStudySelection";
import { useStudySync } from "./useStudySync";

export function useStudy() {
	prepareUserStorage();
	const state = ref(loadCurrentState());
	const studies = computed(() => state.value.studies);
	const { activeStudyId, study, selectedChapterId, selectedColor, currentChapter, switchStudy } =
		useStudySelection({ state, studies });
	const studyUrl = ref<string>("");
	const showImport = ref<boolean>(false);
	const error = ref<string>("");
	const { lichessAccessToken, isConnectingLichess, connectLichess, disconnectLichess } =
		useLichessAuth({ studyUrl, showImport, error });
	const { isImporting, importStudy } = useStudyImport({
		state,
		studies,
		activeStudyId,
		selectedChapterId,
		selectedColor,
		studyUrl,
		lichessAccessToken,
		showImport,
		error,
	});
	const { isSyncing, syncStudy } = useStudySync({
		state,
		studies,
		study,
		selectedChapterId,
		lichessAccessToken,
		error,
	});
	const { resetChapterProgress, resetStudyProgress } = useProgressReset({
		state,
		study,
		currentChapter,
	});
	const { removeStudy } = useStudyRemoval({
		state,
		studies,
		study,
		activeStudyId,
		selectedChapterId,
		showImport,
	});
	const cloudLibrary = useCloudLibrary({
		state,
		studies,
		activeStudyId,
		selectedChapterId,
		lichessAccessToken,
		connectLichess,
		disconnectLichess,
	});

	watch(state, (value) => saveCurrentState(value), {
		deep: true,
		flush: "sync",
		immediate: true,
	});

	return {
		...cloudLibrary,
		state,
		studies,
		study,
		activeStudyId,
		studyUrl,
		lichessAccessToken,
		isConnectingLichess,
		currentChapter,
		selectedChapterId,
		selectedColor,
		isImporting,
		isSyncing,
		showImport,
		error,
		importStudy,
		syncStudy,
		switchStudy,
		removeStudy,
		resetChapterProgress,
		resetStudyProgress,
	};
}
