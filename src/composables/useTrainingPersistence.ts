import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { positionAtPath } from "../lib/repertoire";
import type { BoardColor, Chapter, Study } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

function resetSessionPosition(session: TrainingSessionState) {
	session.hadMistake.value = false;
	session.currentPosition.value = null;
	session.targetMoveId.value = undefined;
}

// Re-syncing a study replaces chapter/move objects in place; rebind to the fresh tree.
function watchChapterRebind(
	currentChapter: ComputedRef<Chapter | undefined>,
	session: TrainingSessionState,
	chooseNextCard: (force: boolean) => void
) {
	watch(currentChapter, (chapter, previous) => {
		if (
			!chapter ||
			!previous ||
			chapter.id !== previous.id ||
			chapter.moves === previous.moves
		) {
			return;
		}

		const current = session.currentPosition.value;
		const rebound = current
			? positionAtPath({ chapter, path: current.path.map((move) => move.id) })
			: undefined;
		if (!rebound) {
			chooseNextCard(false);
			return;
		}

		session.currentPosition.value = rebound;
		const hasTarget = rebound.moves.some((move) => move.id === session.targetMoveId.value);
		const summary =
			session.status.value === "complete" ||
			session.status.value === "caughtUp" ||
			session.status.value === "empty";
		if (!summary && !hasTarget) chooseNextCard(false);
	});
}

export function useTrainingPersistence({
	study,
	currentChapter,
	selectedColor,
	session,
	chooseNextCard,
	invalidate,
}: {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
	chooseNextCard: (force: boolean) => void;
	invalidate: () => void;
}) {
	const resetToQueue = () => {
		invalidate();
		session.sessionReviews.value = 0;
		resetSessionPosition(session);
		chooseNextCard(false);
	};

	watch([() => study.value?.id, () => currentChapter.value?.id, selectedColor], resetToQueue, {
		immediate: true,
	});
	watchChapterRebind(currentChapter, session, chooseNextCard);

	return { restartTraining: resetToQueue };
}
