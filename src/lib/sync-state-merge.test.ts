import { describe, expect, it } from "vitest";

import { mergeSyncState } from "./sync-state-merge";
import type { PersistedState, UserStats } from "./types";

const stats = (updatedAt: number): UserStats => ({
	totalPoints: updatedAt,
	streakDays: 1,
	lastDay: "2026-12-29",
	updatedAt,
});

const baseState = (): PersistedState => ({
	version: 4,
	studies: [],
	progress: {},
	preferences: { color: "white" },
	stats: stats(1000),
});

describe("mergeSyncState", () => {
	it("keeps the state reference untouched on a no-op sync", () => {
		const state = baseState();
		const merged = mergeSyncState({ state, progress: {}, removeIds: [], stats: stats(1000) });
		expect(merged.next).toBe(state);
	});

	it("applies changed stats and flags active study removal", () => {
		const state = baseState();
		state.activeStudyId = "s1";
		state.studies = [
			{ id: "s1", url: "", title: "S1", importedAt: "", chapters: [] },
			{ id: "s2", url: "", title: "S2", importedAt: "", chapters: [] },
		];
		const merged = mergeSyncState({
			state,
			progress: {},
			removeIds: ["s1"],
			stats: stats(2000),
		});
		expect(merged.activeStudyRemoved).toBe(true);
		expect(merged.next.stats?.updatedAt).toBe(2000);
		expect(merged.next.studies.map((s) => s.id)).toEqual(["s2"]);
	});
});
