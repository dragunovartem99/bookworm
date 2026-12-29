import { computed, ref, watch } from "vue";
import type { Ref } from "vue";

import { updateLocalStudyColor } from "../lib/study-updates";
import type { BoardColor, PersistedState } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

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
	const selectedColor = ref<BoardColor>(
		study.value?.color ?? state.value.preferences.color ?? "white"
	);
	const currentChapter = computed(() => {
		const chapters = study.value?.chapters ?? [];
		return chapters.find((chapter) => chapter.id === selectedChapterId.value) ?? chapters[0];
	});

	watch(activeStudyId, (id) => {
		commitLocalEdit({
			edit: ({ state: current, outbox }) => ({
				state: { ...current, activeStudyId: id },
				outbox,
			}),
		});
	});
	watch(
		() => study.value?.color,
		(color) => {
			const next = color ?? "white";
			if (selectedColor.value !== next) selectedColor.value = next;
		}
	);
	watch(selectedColor, (color) => {
		const currentStudy = study.value;
		commitLocalEdit({
			edit: ({ state: current, outbox }) => {
				if (currentStudy && (currentStudy.color ?? "white") !== color)
					return updateLocalStudyColor({
						state: current,
						outbox,
						studyId: currentStudy.id,
						color,
					});
				return {
					state: { ...current, preferences: { ...current.preferences, color } },
					outbox,
				};
			},
		});
	});
	watch([() => currentChapter.value?.id], ([chapterId]) => {
		if (!chapterId) return;
		commitLocalEdit({
			edit: ({ state: current, outbox }) => ({
				state: { ...current, preferences: { ...current.preferences, chapterId } },
				outbox,
			}),
		});
	});

	function switchStudy(event: Event) {
		activeStudyId.value = (event.target as HTMLSelectElement).value;
		selectedChapterId.value = study.value?.chapters[0]?.id ?? "";
		selectedColor.value = study.value?.color ?? "white";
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
