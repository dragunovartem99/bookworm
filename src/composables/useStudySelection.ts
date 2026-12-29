import { computed, ref, watch } from "vue";
import type { Ref } from "vue";

import type { BoardColor, PersistedState } from "../lib/types";

export function useStudySelection({
	state,
	studies,
}: {
	state: Ref<PersistedState>;
	studies: Readonly<Ref<PersistedState["studies"]>>;
}) {
	const activeStudyId = ref<string>(state.value.activeStudyId ?? studies.value[0]?.id ?? "");
	const study = computed(
		() => studies.value.find((item) => item.id === activeStudyId.value) ?? studies.value[0]
	);
	const selectedChapterId = ref<string>(
		state.value.preferences.chapterId ?? study.value?.chapters[0]?.id ?? ""
	);
	const selectedColor = ref<BoardColor>(state.value.preferences.color);
	const currentChapter = computed(() => {
		const chapters = study.value?.chapters ?? [];
		return chapters.find((chapter) => chapter.id === selectedChapterId.value) ?? chapters[0];
	});

	watch(activeStudyId, (id) => {
		state.value.activeStudyId = id;
	});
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

	return {
		activeStudyId,
		study,
		selectedChapterId,
		selectedColor,
		currentChapter,
		switchStudy,
	};
}
