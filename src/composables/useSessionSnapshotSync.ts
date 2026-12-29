import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { positionAtPath } from "../lib/repertoire";
import { saveSessionSnapshot } from "../lib/training-session-store";
import type { TrainingSessionContext } from "../lib/training-session-store";
import type { BoardColor, Chapter, Study } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type SyncDeps = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
};

function contextOf(deps: SyncDeps): TrainingSessionContext | undefined {
	const { study, currentChapter, selectedColor } = deps;
	if (!study.value || !currentChapter.value) return undefined;

	return {
		studyId: study.value.id,
		importedAt: study.value.importedAt,
		chapterId: currentChapter.value.id,
		color: selectedColor.value,
	};
}

// Re-syncing a study replaces chapter/move objects in place. Rebind the current
// position to the fresh tree without resetting the board or session counters.
function watchChapterRebind(
	currentChapter: SyncDeps["currentChapter"],
	session: TrainingSessionState
) {
	watch(currentChapter, (chapter, previous) => {
		if (!chapter || !previous || chapter.id !== previous.id) return;
		if (chapter.moves === previous.moves || !session.currentPosition.value) return;

		const position = positionAtPath({
			chapter,
			path: session.currentPosition.value.path.map((move) => move.id),
		});
		if (position) session.currentPosition.value = position;
	});
}

function watchSnapshotSave(deps: SyncDeps) {
	const { session } = deps;
	watch(
		[
			session.currentPosition,
			session.status,
			session.statusMessage,
			session.hadMistake,
			session.sessionReviews,
		],
		() => {
			const current = contextOf(deps);
			if (!current) return;

			saveSessionSnapshot({
				...current,
				version: 1,
				path: session.currentPosition.value?.path.map((move) => move.id) ?? null,
				status: session.status.value,
				statusMessage: session.statusMessage.value,
				hadMistake: session.hadMistake.value,
				sessionReviews: session.sessionReviews.value,
				visitedFens: [...session.visitedFens],
			});
		},
		{ flush: "sync", immediate: true }
	);
}

export function useSessionSnapshotSync(deps: SyncDeps) {
	watchChapterRebind(deps.currentChapter, deps.session);
	watchSnapshotSave(deps);
}
