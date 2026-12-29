import type { ReviewResult, UserStats } from "./types";

const POINTS_PER_RECALL = 10;

export function emptyUserStats(): UserStats {
	return { totalPoints: 0, streakDays: 0, lastDay: "", updatedAt: 0 };
}

export function localDayKey(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function yesterdayKey(now: Date): string {
	return localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
}

export function applyReviewReward({
	stats,
	result,
	now = new Date(),
}: {
	stats?: UserStats;
	result: ReviewResult;
	now?: Date;
}): UserStats {
	const base = stats ?? emptyUserStats();
	if (result === "failed") return base;

	const today = localDayKey(now);
	const nextStreak =
		base.lastDay === today
			? base.streakDays
			: base.lastDay === yesterdayKey(now)
				? base.streakDays + 1
				: 1;
	const nextPoints = base.totalPoints + (result === "recalled" ? POINTS_PER_RECALL : 0);
	if (nextPoints === base.totalPoints && nextStreak === base.streakDays) return base;

	return {
		totalPoints: nextPoints,
		streakDays: nextStreak,
		lastDay: today,
		updatedAt: now.getTime(),
	};
}

export function streakTone({
	stats,
	now = new Date(),
}: {
	stats: UserStats;
	now?: Date;
}): "none" | "pending" | "active" {
	if (stats.streakDays === 0) return "none";
	if (stats.lastDay === localDayKey(now)) return "active";
	if (stats.lastDay === yesterdayKey(now)) return "pending";
	return "none";
}
