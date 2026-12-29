import { describe, expect, it } from "vitest";

import { applySyncStats, collectDirtyStats } from "./sync-stats";
import type { UserStats } from "./types";

const stats = (overrides: Partial<UserStats> = {}): UserStats => ({
	totalPoints: 10,
	streakDays: 1,
	lastDay: "2026-12-29",
	updatedAt: 1000,
	...overrides,
});

describe("sync-stats", () => {
	it("sends only stats that differ from the mirror", () => {
		expect(collectDirtyStats({ stats: stats(), syncedStats: stats() })).toBeUndefined();
		expect(
			collectDirtyStats({ stats: stats({ totalPoints: 20 }), syncedStats: stats() })
		).toEqual(stats({ totalPoints: 20 }));
	});

	it("applies server LWW without clobbering newer in-flight local edits", () => {
		const merged = applySyncStats({
			localStats: stats({ totalPoints: 50, updatedAt: 3000 }),
			syncedStats: stats({ totalPoints: 10, updatedAt: 1000 }),
			serverStats: stats({ totalPoints: 20, updatedAt: 2000 }),
			pushed: true,
		});
		// Local edit (3000) stays local and remains dirty against server mirror (2000).
		expect(merged.stats?.totalPoints).toBe(50);
		expect(merged.syncedStats?.updatedAt).toBe(2000);
		expect(collectDirtyStats(merged)?.updatedAt).toBe(3000);
	});

	it("adopts newer server stats when local state is older", () => {
		const merged = applySyncStats({
			localStats: stats({ totalPoints: 10, updatedAt: 1000 }),
			syncedStats: stats({ totalPoints: 10, updatedAt: 1000 }),
			serverStats: stats({ totalPoints: 70, updatedAt: 2500 }),
			pushed: false,
		});
		expect(merged.stats).toEqual(stats({ totalPoints: 70, updatedAt: 2500 }));
		expect(collectDirtyStats(merged)).toBeUndefined();
	});
});
