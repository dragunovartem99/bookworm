import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { positionAtPath } from "../lib/repertoire";
import type { BoardColor, Chapter, Study } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";
import { useTrainingSnapshot } from "./useTrainingSnapshot";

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
		if (!rebound) return chooseNextCard(false);

		session.currentPosition.value = rebound;
		const hasTarget = rebound.moves.some((move) => move.id === session.targetMoveId.value);
		const summary = ["complete", "caughtUp", "empty"].includes(session.status.value);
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
	runOpponent,
	getToken,
}: {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
	chooseNextCard: (force: boolean) => void;
	invalidate: () => void;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
}) {
	const { restoreSnapshot } = useTrainingSnapshot({
		study,
		currentChapter,
		selectedColor,
		session,
		runOpponent,
		getToken,
	});
	const resetToQueue = () => {
		invalidate();
		session.sessionReviews.value = 0;
		resetSessionPosition(session);
		chooseNextCard(false);
	};

	let initial = true;
	watch(
		[() => study.value?.id, () => currentChapter.value?.id, selectedColor],
		() => {
			if (initial) {
				initial = false;
				if (restoreSnapshot()) return;
			}
			resetToQueue();
		},
		{ immediate: true }
	);
	watchChapterRebind(currentChapter, session, chooseNextCard);

	return { restartTraining: resetToQueue };
}
