import { MAX_CARD_KEY_LENGTH } from "./outbox";
import type { RemoteCard, RemoteReset, RemoteStudy } from "./sync-types";
import type { UserStats } from "./types";

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readStudy(value: unknown): RemoteStudy | undefined {
	if (
		!isRecord(value) ||
		typeof value.studyId !== "string" ||
		typeof value.title !== "string" ||
		typeof value.updatedAt !== "number"
	)
		return undefined;
	return {
		studyId: value.studyId,
		title: value.title,
		color: value.color === "black" ? "black" : "white",
		updatedAt: value.updatedAt,
		deleted: Boolean(value.deleted),
	};
}

export function readCard(value: unknown): RemoteCard | undefined {
	if (
		!isRecord(value) ||
		typeof value.cardKey !== "string" ||
		value.cardKey.length === 0 ||
		value.cardKey.length > MAX_CARD_KEY_LENGTH ||
		![value.dueAt, value.interval, value.reviews, value.lapses, value.reviewedAt].every(
			(n) => typeof n === "number"
		)
	)
		return undefined;
	return {
		cardKey: value.cardKey,
		dueAt: value.dueAt as number,
		interval: value.interval as number,
		reviews: value.reviews as number,
		lapses: value.lapses as number,
		reviewedAt: value.reviewedAt as number,
		deleted: Boolean(value.deleted),
	};
}

export function readReset(value: unknown): RemoteReset | undefined {
	if (!isRecord(value) || typeof value.prefix !== "string" || typeof value.resetAt !== "number") {
		return undefined;
	}
	return { prefix: value.prefix, resetAt: value.resetAt };
}

export function readStats(value: unknown): UserStats | undefined {
	if (
		!isRecord(value) ||
		typeof value.totalPoints !== "number" ||
		typeof value.streakDays !== "number" ||
		typeof value.lastDay !== "string" ||
		typeof value.updatedAt !== "number"
	)
		return undefined;
	return {
		totalPoints: value.totalPoints,
		streakDays: value.streakDays,
		lastDay: value.lastDay,
		updatedAt: value.updatedAt,
	};
}
