import type { TrainingSessionState } from "../composables/createTrainingSessionState";
import { positionAtPath } from "./repertoire";
import type { Chapter } from "./types";

export function resetSessionPosition(session: TrainingSessionState): void {
	session.hadMistake.value = false;
	session.currentPosition.value = null;
	session.targetMoveId.value = undefined;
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
