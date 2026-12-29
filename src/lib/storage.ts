import { migrateCanonicalCardKeys, migrateMoveProgress } from "./progress-migration";
import type { CardProgress, PersistedState, Preferences, Study } from "./types";

export const emptyState = (): PersistedState => ({
	version: 4,
	studies: [],
	progress: {},
	preferences: { color: "white" },
});

function toVersion4({
	studies,
	progress,
	preferences,
	activeStudyId,
}: {
	studies: Study[];
	progress: Record<string, CardProgress>;
	preferences: Preferences;
	activeStudyId?: string;
}): PersistedState {
	return {
		version: 4,
		studies,
		...(activeStudyId ? { activeStudyId } : {}),
		progress: migrateCanonicalCardKeys({ studies, progress }),
		preferences,
	};
}

function migrateV2OrV3(state: Record<string, unknown>): PersistedState {
	const studies = state.studies as Study[];
	const preferences = state.preferences as Preferences;
	const activeStudyId = state.activeStudyId as string | undefined;
	const rawProgress = state.progress as Record<string, CardProgress>;
	const progress =
		state.version === 2 ? migrateMoveProgress({ studies, progress: rawProgress }) : rawProgress;

	return toVersion4({ studies, progress, preferences, activeStudyId });
}

function migrateV1(state: Record<string, unknown>): PersistedState {
	const study = state.study as Study | null;
	const studies = study ? [study] : [];
	const progress = migrateMoveProgress({
		studies,
		progress: state.progress as Record<string, CardProgress>,
	});

	return toVersion4({
		studies,
		progress,
		preferences: state.preferences as Preferences,
		activeStudyId: study?.id,
	});
}

function isV4Shape(state: Record<string, unknown>): boolean {
	if (typeof state.progress !== "object" || state.progress === null) return false;
	if (Array.isArray(state.progress)) return false;
	const preferences = state.preferences as Preferences | undefined;
	return preferences?.color === "white" || preferences?.color === "black";
}

function migrateState(state: Record<string, unknown>): PersistedState {
	if (state.version === 4 && Array.isArray(state.studies) && isV4Shape(state)) {
		return state as unknown as PersistedState;
	}
	if ((state.version === 2 || state.version === 3) && Array.isArray(state.studies)) {
		return migrateV2OrV3(state);
	}
	if (state.version === 1 && "study" in state) {
		return migrateV1(state);
	}

	throw new Error("This is not valid Bookworm data");
}

export function parseStateValue(state: unknown): PersistedState {
	if (typeof state !== "object" || state === null) {
		throw new Error("This is not valid Bookworm data");
	}

	return migrateState(state as Record<string, unknown>);
}

export function parseState(value: string): PersistedState {
	return parseStateValue(JSON.parse(value));
}
