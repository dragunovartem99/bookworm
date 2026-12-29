import type { UserStats } from "./types";

export function sameStats(a?: UserStats, b?: UserStats): boolean {
	if (!a || !b) return a === b;
	return (
		a.totalPoints === b.totalPoints &&
		a.streakDays === b.streakDays &&
		a.lastDay === b.lastDay &&
		a.updatedAt === b.updatedAt
	);
}

export function collectDirtyStats({
	stats,
	syncedStats,
}: {
	stats?: UserStats;
	syncedStats?: UserStats;
}): UserStats | undefined {
	if (!stats || sameStats(stats, syncedStats)) return undefined;
	return { ...stats };
}

export function applySyncStats({
	localStats,
	syncedStats,
	serverStats,
	pushed,
}: {
	localStats?: UserStats;
	syncedStats?: UserStats;
	serverStats?: UserStats;
	pushed: boolean;
}): { stats?: UserStats; syncedStats?: UserStats } {
	let stats = localStats ? { ...localStats } : undefined;
	let nextSynced = syncedStats ? { ...syncedStats } : undefined;

	if (serverStats) {
		if (!stats || serverStats.updatedAt >= stats.updatedAt) stats = { ...serverStats };
		nextSynced = { ...serverStats };
	} else if (pushed && stats) {
		nextSynced = { ...stats };
	}

	return { stats, syncedStats: nextSynced };
}
