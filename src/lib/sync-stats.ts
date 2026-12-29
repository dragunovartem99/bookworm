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
}: {
	localStats?: UserStats;
	syncedStats?: UserStats;
	serverStats?: UserStats;
}): { stats?: UserStats; syncedStats?: UserStats } {
	let stats = localStats ? { ...localStats } : undefined;
	let nextSynced = syncedStats ? { ...syncedStats } : undefined;

	if (serverStats) {
		if (!stats || serverStats.updatedAt >= stats.updatedAt) stats = { ...serverStats };
		nextSynced = { ...serverStats };
	}

	return {
		...(stats ? { stats } : {}),
		...(nextSynced ? { syncedStats: nextSynced } : {}),
	};
}
