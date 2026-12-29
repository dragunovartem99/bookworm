import type { StudyEditSnapshot } from "./study-edits";
import { updateLocalStudyColor } from "./study-updates";
import type { BoardColor, Study } from "./types";

export type StudySelectionInput = {
	studyId: string;
	chapterId?: string;
	color?: BoardColor;
};

export function updateSelectedStudyColor({
	state,
	outbox,
	study,
	color,
}: StudyEditSnapshot & { study?: Study; color: BoardColor }): StudyEditSnapshot {
	if (study && (study.color ?? "white") !== color) {
		return updateLocalStudyColor({ state, outbox, studyId: study.id, color });
	}

	return {
		state: { ...state, preferences: { ...state.preferences, color } },
		outbox,
	};
}

export function updateStudySelection({
	state,
	outbox,
	selection,
}: StudyEditSnapshot & { selection: StudySelectionInput }): StudyEditSnapshot {
	const { studyId, chapterId, color } = selection;
	const selected = state.studies.find((item) => item.id === studyId);
	const chapter =
		selected?.chapters.find((item) => item.id === chapterId) ?? selected?.chapters[0];
	const next = {
		state: {
			...state,
			activeStudyId: studyId,
			preferences: { ...state.preferences, chapterId: chapter?.id },
		},
		outbox,
	};
	if (!selected) return next;

	const nextColor = color ?? selected.color ?? "white";
	if ((selected.color ?? "white") !== nextColor) {
		return updateLocalStudyColor({
			state: next.state,
			outbox: next.outbox,
			studyId,
			color: nextColor,
		});
	}

	return {
		state: {
			...next.state,
			preferences: { ...next.state.preferences, color: nextColor },
		},
		outbox: next.outbox,
	};
}
