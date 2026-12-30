import type { BoardColor, SessionStatus, StatusMessage } from "./types";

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

function isStatusMessage(value: unknown): value is StatusMessage {
	return (
		typeof value === "object" &&
		value !== null &&
		"key" in value &&
		typeof value.key === "string"
	);
}
