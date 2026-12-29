import type { PersistedState } from "./types";

export { parseOutbox } from "./outbox-storage";

export function emptyState(): PersistedState {
	return {
		version: 4,
		studies: [],
		progress: {},
		preferences: { color: "white" },
	};
}

export function parseStateValue(state: unknown): PersistedState {
	if (typeof state !== "object" || state === null) {
		throw new Error("This is not valid Bookworm data");
	}
	const raw = state as Record<string, unknown>;
	const preferences = raw.preferences as { color?: unknown } | undefined;
	if (
		raw.version !== 4 ||
		!Array.isArray(raw.studies) ||
		typeof raw.progress !== "object" ||
		raw.progress === null ||
		Array.isArray(raw.progress) ||
		(preferences?.color !== "white" && preferences?.color !== "black")
	) {
		throw new Error("This is not valid Bookworm data");
	}
	return raw as unknown as PersistedState;
}

export function parseState(value: string): PersistedState {
	return parseStateValue(JSON.parse(value));
}
