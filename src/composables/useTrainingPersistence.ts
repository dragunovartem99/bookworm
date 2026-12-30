import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { positionAtPath } from "../lib/repertoire";
import { loadSessionSnapshot } from "../lib/training-session-store";
import type { TrainingSessionSnapshot } from "../lib/training-session-store";
import type { BoardColor, Chapter, Study, TrainingPosition } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";
import { useSessionSnapshotSync } from "./useSessionSnapshotSync";

type PersistenceOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
	restorePosition: (restore: {
		position: TrainingPosition;
		snapshot: TrainingSessionSnapshot;
	}) => void;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
	invalidate: () => void;
	chooseNextCard: () => void;
};

export function useTrainingPersistence(options: PersistenceOptions) {
	const { study, currentChapter, selectedColor, session, restorePosition } = options;

	function restoreTraining(): boolean {
		const chapter = currentChapter.value;
		if (!chapter || !study.value) return false;

		const snapshot = loadSessionSnapshot({
			studyId: study.value.id,
			importedAt: study.value.importedAt,
			chapterId: chapter.id,
			color: selectedColor.value,
		});
		if (!snapshot || snapshot.path === null) return false;

		const position = positionAtPath({ chapter, path: snapshot.path });
		if (!position) return false;

		restorePosition({ position, snapshot });

		if (snapshot.status === "correct" || snapshot.status === "opponent") {
			void options.runOpponent(options.getToken());
		}

		return true;
	}

	function startTraining({ restore = true }: { restore?: boolean } = {}) {
		options.invalidate();
		session.sessionReviews.value = 0;
		session.currentPosition.value = null;
		session.visitedFens.clear();
		session.targetMoveId.value = undefined;
		session.hadMistake.value = false;

		if (!restore || !restoreTraining()) options.chooseNextCard();
	}

	watch(
		[() => study.value?.id, () => currentChapter.value?.id, selectedColor],
		() => startTraining(),
		{ immediate: true }
	);

	useSessionSnapshotSync({ study, currentChapter, selectedColor, session });

	return { restartTraining: () => startTraining({ restore: false }) };
}
