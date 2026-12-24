import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { positionAtPath } from "../lib/repertoire";
import { loadSessionSnapshot, saveSessionSnapshot } from "../lib/training-session-store";
import type { TrainingSessionSnapshot } from "../lib/training-session-store";
import type { BoardColor, Chapter, Study, TrainingPosition } from "../lib/types";
import type { TrainingSession } from "./useTrainingSession";

type PersistenceOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSession;
	restorePosition: (restore: {
		position: TrainingPosition;
		snapshot: TrainingSessionSnapshot;
	}) => void;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
	invalidate: () => void;
	chooseNextCard: () => void;
};

export function useTrainingPersistence({
	study,
	currentChapter,
	selectedColor,
	session,
	restorePosition,
	runOpponent,
	getToken,
	invalidate,
	chooseNextCard,
}: PersistenceOptions) {
	function context() {
		if (!study.value || !currentChapter.value) return undefined;

		return {
			studyId: study.value.id,
			importedAt: study.value.importedAt,
			chapterId: currentChapter.value.id,
			color: selectedColor.value,
		};
	}

	function restoreTraining(): boolean {
		const chapter = currentChapter.value;
		const current = context();
		if (!chapter || !current) return false;

		const snapshot = loadSessionSnapshot(current);
		if (!snapshot || snapshot.path === null) return false;

		const position = positionAtPath({ chapter, path: snapshot.path });
		if (!position) return false;

		restorePosition({ position, snapshot });

		if (snapshot.status === "correct" || snapshot.status === "opponent") {
			void runOpponent(getToken());
		}

		return true;
	}

	function startTraining({ restore = true }: { restore?: boolean } = {}) {
		invalidate();
		session.sessionReviews.value = 0;
		session.currentPosition.value = null;
		session.visitedFens.clear();
		session.hadMistake.value = false;

		if (!restore || !restoreTraining()) chooseNextCard();
	}

	watch(
		[
			() => study.value?.id,
			() => study.value?.importedAt,
			() => currentChapter.value?.id,
			selectedColor,
		],
		() => startTraining(),
		{ immediate: true }
	);

	watch(
		[
			session.currentPosition,
			session.status,
			session.statusMessage,
			session.hadMistake,
			session.sessionReviews,
		],
		() => {
			const current = context();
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

	return { restartTraining: () => startTraining({ restore: false }) };
}
