import type { CardProgress, PersistedState, Study } from "./types";

export const testCard = (iso: string): CardProgress => ({
	due: "2026-02-01T00:00:00.000Z",
	interval: 1,
	reviews: 1,
	lapses: 0,
	lastReviewed: iso,
});

export const testStudy = (id: string, title: string, iso: string): Study => ({
	id,
	url: "",
	title,
	importedAt: iso,
	updatedAt: iso,
	chapters: [],
});

export const testStats = (updatedAt: number) => ({
	totalPoints: 10,
	streakDays: 1,
	lastDay: "2026-12-29",
	updatedAt,
});

export const testState = (
	studies: Study[],
	progress: Record<string, CardProgress>
): PersistedState => ({
	version: 4,
	studies,
	progress,
	preferences: { color: "white" },
});
