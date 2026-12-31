import { watch } from "vue";

import type { TrainingSessionState } from "../composables/createTrainingSessionState";
import { positionAtPath } from "./repertoire";
import { saveSessionSnapshot, sessionSnapshotOf } from "./training-session-store";
import type { TrainingSessionContext, TrainingSessionSnapshot } from "./training-session-store";
import type { Chapter, TrainingPosition } from "./types";

export function resetSessionPosition(session: TrainingSessionState): void {
	session.hadMistake.value = false;
	session.currentPosition.value = null;
	session.targetMoveId.value = undefined;
}

export function watchSessionSnapshotSave(
	session: TrainingSessionState,
	contextOf: () => TrainingSessionContext | undefined
): void {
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
			if (!context || session.statusMessage.value.key === "training.prompt.walkingPath")
				return;
			saveSessionSnapshot(sessionSnapshotOf(context, session));
		},
		{ flush: "sync" }
	);
}

export function applySessionSnapshot(
	snapshot: TrainingSessionSnapshot,
	restored: { position: TrainingPosition; targetMoveId?: string },
	session: TrainingSessionState
): void {
	session.currentPosition.value = restored.position;
	session.targetMoveId.value = restored.targetMoveId;
	session.hadMistake.value = snapshot.hadMistake;
	session.status.value = snapshot.status;
	session.statusMessage.value = snapshot.statusMessage;
	session.sessionReviews.value = snapshot.sessionReviews;
}

export function rebindSessionPosition(
	chapter: Chapter | undefined,
	previous: Chapter | undefined,
	session: TrainingSessionState,
	chooseNextCard: (force: boolean) => void
): void {
	if (!chapter || !previous || chapter.id !== previous.id || chapter.moves === previous.moves)
		return;
	const current = session.currentPosition.value;
	const rebound = current
		? positionAtPath({ chapter, path: current.path.map((move) => move.id) })
		: undefined;
	if (!rebound) return chooseNextCard(false);

	session.currentPosition.value = rebound;
	const hasTarget = rebound.moves.some((move) => move.id === session.targetMoveId.value);
	const summary = ["complete", "caughtUp", "empty"].includes(session.status.value);
	if (!summary && !hasTarget) chooseNextCard(false);
}
