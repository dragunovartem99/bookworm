import { migrateMoveProgress } from "./progress-migration";
import type { PersistedState, Study } from "./types";

const STORAGE_KEY = "bookworm:state:v1";

export const emptyState = (): PersistedState => ({
	version: 3,
	studies: [],
	progress: {},
	preferences: { color: "white" },
});

function migrateState(state: Record<string, unknown>): PersistedState {
	if (state.version === 3 && Array.isArray(state.studies)) {
		return state as unknown as PersistedState;
	}

	if (state.version === 2 && Array.isArray(state.studies)) {
		const studies = state.studies as Study[];
		return {
			...(state as unknown as Omit<PersistedState, "version">),
			version: 3,
			progress: migrateMoveProgress({
				studies,
				progress: state.progress as PersistedState["progress"],
			}),
		};
	}

	if (state.version === 1 && "study" in state) {
		const study = state.study as Study | null;
		const studies = study ? [study] : [];

		return {
			version: 3,
			studies,
			activeStudyId: study?.id,
			progress: migrateMoveProgress({
				studies,
				progress: state.progress as PersistedState["progress"],
			}),
			preferences: state.preferences as PersistedState["preferences"],
		};
	}

	throw new Error("This is not valid Bookworm data");
}

export function parseState(value: string): PersistedState {
	const state: unknown = JSON.parse(value);

	if (typeof state !== "object" || state === null) {
		throw new Error("This is not valid Bookworm data");
	}

	return migrateState(state as Record<string, unknown>);
}

export function loadState(): PersistedState {
	try {
		const value = localStorage.getItem(STORAGE_KEY);
		return value ? parseState(value) : emptyState();
	} catch {
		return emptyState();
	}
}

export function saveState(state: PersistedState): void {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
