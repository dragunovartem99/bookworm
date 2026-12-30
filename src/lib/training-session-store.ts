import type { TrainingSessionState } from "../composables/createTrainingSessionState";
import { positionAtPath } from "./repertoire";
import type { BoardColor, Chapter, SessionStatus, StatusMessage, TrainingPosition } from "./types";

export type TrainingSessionContext = {
	studyId: string;
	chapterId: string;
	color: BoardColor;
};

export type TrainingSessionSnapshot = TrainingSessionContext & {
	version: 1;
	path: string[] | null;
	targetMoveId?: string;
	status: SessionStatus;
	statusMessage: StatusMessage;
	hadMistake: boolean;
	sessionReviews: number;
};

const STORAGE_KEY = "bookworm:training-session:v1";
const statuses = new Set<SessionStatus>([
	"learn",
	"ready",
	"wrong",
	"opponent",
	"complete",
	"caughtUp",
	"empty",
]);

export function saveSessionSnapshot(snapshot: TrainingSessionSnapshot): void {
	try {
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
	} catch {
		// Storage unavailable (private mode / quota); training still works.
	}
}

export function loadSessionSnapshot(
	context: TrainingSessionContext
): TrainingSessionSnapshot | undefined {
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return undefined;

		const snapshot = JSON.parse(raw) as Partial<TrainingSessionSnapshot>;
		const sameContext =
			snapshot.studyId === context.studyId &&
			snapshot.chapterId === context.chapterId &&
			snapshot.color === context.color;
		const valid =
			snapshot.version === 1 &&
			(snapshot.path === null || Array.isArray(snapshot.path)) &&
			statuses.has(snapshot.status as SessionStatus) &&
			isStatusMessage(snapshot.statusMessage) &&
			typeof snapshot.hadMistake === "boolean" &&
			typeof snapshot.sessionReviews === "number";

		return sameContext && valid ? (snapshot as TrainingSessionSnapshot) : undefined;
	} catch {
		return undefined;
	}
}

export function resolveSnapshotPosition(
	snapshot: TrainingSessionSnapshot,
	chapter: Chapter
): { position: TrainingPosition; targetMoveId?: string } | undefined {
	if (!snapshot.path) return undefined;
	const position = positionAtPath({ chapter, path: snapshot.path });
	if (!position) return undefined;

	return {
		position,
		targetMoveId: position.moves.some((move) => move.id === snapshot.targetMoveId)
			? snapshot.targetMoveId
			: undefined,
	};
}

export function sessionSnapshotOf(
	context: TrainingSessionContext,
	session: TrainingSessionState
): TrainingSessionSnapshot {
	return {
		...context,
		version: 1,
		path: session.currentPosition.value?.path.map((move) => move.id) ?? null,
		targetMoveId: session.targetMoveId.value,
		status: session.status.value,
		statusMessage: session.statusMessage.value,
		hadMistake: session.hadMistake.value,
		sessionReviews: session.sessionReviews.value,
	};
}

function isStatusMessage(value: unknown): value is StatusMessage {
	return (
		typeof value === "object" &&
		value !== null &&
		"key" in value &&
		typeof value.key === "string"
	);
}
