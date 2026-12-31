import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import {
	applySessionSnapshot,
	rebindSessionPosition,
	resetSessionPosition,
	watchSessionSnapshotSave,
} from "../lib/session-position";
import { loadSessionSnapshot, resolveSnapshotPosition } from "../lib/training-session-store";
import type {
	TrainingSessionContext,
	TrainingSessionSnapshot,
} from "../lib/training-session-store";
import type { BoardColor, Chapter, Study, TrainingPosition } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type PersistenceOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
	chooseNextCard: (force: boolean) => void;
	walkToPosition: (position: TrainingPosition, onArrive: () => void) => void;
	invalidate: () => void;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
};

export function useTrainingPersistence(options: PersistenceOptions) {
	const { study, currentChapter, selectedColor, session } = options;
	const contextOf = (): TrainingSessionContext | undefined => {
		const s = study.value,
			c = currentChapter.value;
		return s && c ? { studyId: s.id, chapterId: c.id, color: selectedColor.value } : undefined;
	};

	watchSessionSnapshotSave(session, contextOf);

	function finishRestore(
		snapshot: TrainingSessionSnapshot,
		restored: { position: TrainingPosition; targetMoveId?: string }
	) {
		options.invalidate();
		applySessionSnapshot(snapshot, restored, session);
		if (snapshot.status === "opponent") void options.runOpponent(options.getToken());
	}

	function restoreSnapshot(): boolean {
		const context = contextOf();
		const chapter = currentChapter.value;
		if (!context || !chapter) return false;
		const snapshot = loadSessionSnapshot(context);
		if (!snapshot) return false;
		const restored = resolveSnapshotPosition(snapshot, chapter);
		if (!restored) return false;

		const summary = ["complete", "caughtUp", "empty"].includes(snapshot.status);
		if (summary || restored.position.path.length === 0) {
			finishRestore(snapshot, restored);
			return true;
		}

		// Always play the path preview on reload into a review position, then restore exact state.
		session.sessionReviews.value = snapshot.sessionReviews;
		options.walkToPosition(restored.position, () => finishRestore(snapshot, restored));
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
