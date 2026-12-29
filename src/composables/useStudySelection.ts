import { computed } from "vue";
import type { Ref } from "vue";

import { commitStudySelection as selectStudy } from "../lib/study-selection";
import { updateSelectedStudyColor } from "../lib/study-selection-state";
import type { BoardColor, PersistedState } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

export function useStudySelection({
	state,
	studies,
}: {
	state: Ref<PersistedState>;
	studies: Readonly<Ref<PersistedState["studies"]>>;
}) {
	const activeStudyId = computed(() => {
		const selected = state.value.activeStudyId;
		return studies.value.some((item) => item.id === selected)
			? selected!
			: (studies.value[0]?.id ?? "");
	});
	const study = computed(
		() => studies.value.find((item) => item.id === activeStudyId.value) ?? studies.value[0]
	);
	const selectedChapterId = computed({
		get: () => {
			const chapters = study.value?.chapters ?? [];
			const selected = state.value.preferences.chapterId;
			return chapters.some((chapter) => chapter.id === selected)
				? selected!
				: (chapters[0]?.id ?? "");
		},
		set: (chapterId: string) =>
			commitLocalEdit({
				edit: ({ state: current, outbox }) => ({
					state: {
						...current,
						preferences: { ...current.preferences, chapterId },
					},
					outbox,
				}),
			}),
	});
	const selectedColor = computed<BoardColor>({
		get: () => study.value?.color ?? state.value.preferences.color ?? "white",
		set: (color) => {
			const currentStudy = study.value;
			commitLocalEdit({
				edit: ({ state: current, outbox }) =>
					updateSelectedStudyColor({
						state: current,
						outbox,
						study: currentStudy,
						color,
					}),
			});
		},
	});
	const currentChapter = computed(() => {
		const chapters = study.value?.chapters ?? [];
		return chapters.find((chapter) => chapter.id === selectedChapterId.value) ?? chapters[0];
	});

	function reconcileSelection() {
		const selected = study.value;
		if (!selected) {
			if (state.value.activeStudyId || state.value.preferences.chapterId) {
				selectStudy({ studyId: "" });
			}
			return;
		}

		const activeChanged = state.value.activeStudyId !== selected.id;
		const chapterId = activeChanged ? selected.chapters[0]?.id : currentChapter.value?.id;
		const color = selected.color ?? "white";
		if (
			state.value.activeStudyId === selected.id &&
			state.value.preferences.chapterId === chapterId &&
			state.value.preferences.color === color
		) {
			return;
		}

		selectStudy({ studyId: selected.id, chapterId, color });
	}

	return {
		activeStudyId,
		study,
		selectedChapterId,
		selectedColor,
		currentChapter,
		selectStudy,
		reconcileSelection,
	};
}
