import { computed, ref, watch } from "vue";

import { loadState, saveState } from "../lib/storage";
import type { BoardColor } from "../lib/types";
import { useLichessAuth } from "./useLichessAuth";
import { useStudyImport } from "./useStudyImport";
import { useStudySync } from "./useStudySync";

export function useStudy() {
	const state = ref(loadState());
	const studies = computed(() => state.value.studies);
	const activeStudyId = ref(state.value.activeStudyId ?? studies.value[0]?.id ?? "");
	const study = computed(
		() => studies.value.find((item) => item.id === activeStudyId.value) ?? studies.value[0]
	);
	const studyUrl = ref("");
	const showImport = ref(false);
	const error = ref("");
	const { lichessAccessToken, isConnectingLichess, connectLichess, disconnectLichess } =
		useLichessAuth({ studyUrl, showImport, error });
	const selectedChapterId = ref(
		state.value.preferences.chapterId ?? study.value?.chapters[0]?.id ?? ""
	);
	const selectedColor = ref<BoardColor>(state.value.preferences.color);
	const currentChapter = computed(() => {
		const chapters = study.value?.chapters ?? [];
		return chapters.find((chapter) => chapter.id === selectedChapterId.value) ?? chapters[0];
	});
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

	watch(state, (value) => saveState(value), { deep: true, flush: "sync", immediate: true });
	watch(activeStudyId, (id) => (state.value.activeStudyId = id));
	watch([() => currentChapter.value?.id, selectedColor], () => {
		if (!currentChapter.value) return;
		state.value.preferences = {
			chapterId: currentChapter.value.id,
			color: selectedColor.value,
		};
	});

	function switchStudy(event: Event) {
		activeStudyId.value = (event.target as HTMLSelectElement).value;
		selectedChapterId.value = study.value?.chapters[0]?.id ?? "";
	}

	function removeStudy() {
		if (
			!study.value ||
			!window.confirm(
				`Remove “${study.value.title}” from this browser? This also deletes its training progress.`
			)
		)
			return;
		const removedId = study.value.id;

		state.value.studies = studies.value.filter((item) => item.id !== removedId);
		state.value.progress = Object.fromEntries(
			Object.entries(state.value.progress).filter(([key]) => !key.startsWith(`${removedId}:`))
		);
		activeStudyId.value = state.value.studies[0]?.id ?? "";
		selectedChapterId.value = state.value.studies[0]?.chapters[0]?.id ?? "";
		showImport.value = false;
	}

	return {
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
		connectLichess,
		disconnectLichess,
		switchStudy,
		removeStudy,
	};
}
