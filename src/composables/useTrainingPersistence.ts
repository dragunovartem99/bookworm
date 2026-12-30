import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { rebindSessionPosition, resetSessionPosition } from "../lib/session-position";
import {
	loadSessionSnapshot,
	resolveSnapshotPosition,
	saveSessionSnapshot,
	sessionSnapshotOf,
} from "../lib/training-session-store";
import type { TrainingSessionContext } from "../lib/training-session-store";
import type { BoardColor, Chapter, Study } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type PersistenceOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
	chooseNextCard: (force: boolean) => void;
	invalidate: () => void;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
};

export function useTrainingPersistence(options: PersistenceOptions) {
	const { study, currentChapter, selectedColor, session } = options;
	const contextOf = (): TrainingSessionContext | undefined =>
		study.value && currentChapter.value
			? {
					studyId: study.value.id,
					chapterId: currentChapter.value.id,
					color: selectedColor.value,
				}
			: undefined;

	watch(
		[
			session.currentPosition,
			session.status,
			session.statusMessage,
			session.hadMistake,
			session.sessionReviews,
			session.targetMoveId,
		],
		() => {
			const context = contextOf();
			if (context) saveSessionSnapshot(sessionSnapshotOf(context, session));
		},
		{ flush: "sync" }
	);

	function restoreSnapshot(): boolean {
		const context = contextOf();
		const chapter = currentChapter.value;
		if (!context || !chapter) return false;
		const snapshot = loadSessionSnapshot(context);
		if (!snapshot) return false;
		const restored = resolveSnapshotPosition(snapshot, chapter);
		if (!restored) return false;

		session.currentPosition.value = restored.position;
		session.targetMoveId.value = restored.targetMoveId;
		session.hadMistake.value = snapshot.hadMistake;
		session.status.value = snapshot.status;
		session.statusMessage.value = snapshot.statusMessage;
		session.sessionReviews.value = snapshot.sessionReviews;
		if (snapshot.status === "opponent") void options.runOpponent(options.getToken());
		return true;
	}

	const resetToQueue = () => {
		options.invalidate();
		session.sessionReviews.value = 0;
		resetSessionPosition(session);
		options.chooseNextCard(false);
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
	watch(currentChapter, (chapter, previous) =>
		rebindSessionPosition(chapter, previous, session, options.chooseNextCard)
	);

	return { restartTraining: resetToQueue };
}
