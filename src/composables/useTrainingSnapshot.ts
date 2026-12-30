import { watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { positionAtPath } from "../lib/repertoire";
import { loadSessionSnapshot, saveSessionSnapshot } from "../lib/training-session-store";
import type { TrainingSessionContext } from "../lib/training-session-store";
import type { BoardColor, Chapter, Study } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type SnapshotOptions = {
	study: ComputedRef<Study | null>;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	session: TrainingSessionState;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
};

export function useTrainingSnapshot(options: SnapshotOptions) {
	const { study, currentChapter, selectedColor, session, runOpponent, getToken } = options;

	function contextOf(): TrainingSessionContext | undefined {
		if (!study.value || !currentChapter.value) return undefined;
		return {
			studyId: study.value.id,
			chapterId: currentChapter.value.id,
			color: selectedColor.value,
		};
	}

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
			if (!context) return;
			saveSessionSnapshot({
				...context,
				version: 1,
				path: session.currentPosition.value?.path.map((move) => move.id) ?? null,
				targetMoveId: session.targetMoveId.value,
				status: session.status.value,
				statusMessage: session.statusMessage.value,
				hadMistake: session.hadMistake.value,
				sessionReviews: session.sessionReviews.value,
			});
		},
		{ flush: "sync" }
	);

	function restoreSnapshot(): boolean {
		const context = contextOf();
		const chapter = currentChapter.value;
		if (!context || !chapter) return false;

		const snapshot = loadSessionSnapshot(context);
		if (!snapshot || !snapshot.path) return false;

		const position = positionAtPath({ chapter, path: snapshot.path });
		if (!position) return false;

		session.currentPosition.value = position;
		session.targetMoveId.value = position.moves.some((m) => m.id === snapshot.targetMoveId)
			? snapshot.targetMoveId
			: undefined;
		session.hadMistake.value = snapshot.hadMistake;
		session.status.value = snapshot.status;
		session.statusMessage.value = snapshot.statusMessage;
		session.sessionReviews.value = snapshot.sessionReviews;

		if (snapshot.status === "opponent") void runOpponent(getToken());
		return true;
	}

	return { restoreSnapshot };
}
