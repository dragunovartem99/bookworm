import type { Outbox } from "./outbox";
import type { PersistedState } from "./types";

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

export function parseOutbox(value: unknown): Outbox | undefined {
	if (typeof value !== "object" || value === null) return undefined;
	const raw = value as Partial<Outbox>;
	if (
		typeof raw.studies !== "object" ||
		raw.studies === null ||
		typeof raw.cards !== "object" ||
		raw.cards === null
	) {
		return undefined;
	}
	return {
		studies: { ...raw.studies },
		cards: { ...raw.cards },
		...(raw.stats ? { stats: raw.stats } : {}),
	};
}
