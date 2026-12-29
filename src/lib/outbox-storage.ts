import { emptyOutbox, MAX_CARD_KEY_LENGTH } from "./outbox";
import type { Outbox, OutboxEntry } from "./outbox";
import type { RemoteCard, RemoteReset, RemoteStudy } from "./sync-types";
import type { UserStats } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrap(value: unknown): unknown {
	return isRecord(value) && "value" in value ? value.value : value;
}

function readStudy(value: unknown): RemoteStudy | undefined {
	const item = unwrap(value);
	if (
		!isRecord(item) ||
		typeof item.studyId !== "string" ||
		typeof item.title !== "string" ||
		typeof item.updatedAt !== "number"
	)
		return undefined;
	return {
		studyId: item.studyId,
		title: item.title,
		color: item.color === "black" ? "black" : "white",
		updatedAt: item.updatedAt,
		deleted: Boolean(item.deleted),
	};
}

function readCard(value: unknown): RemoteCard | undefined {
	const item = unwrap(value);
	if (
		!isRecord(item) ||
		typeof item.cardKey !== "string" ||
		item.cardKey.length === 0 ||
		item.cardKey.length > MAX_CARD_KEY_LENGTH ||
		![item.dueAt, item.interval, item.reviews, item.lapses, item.reviewedAt].every(
			(n) => typeof n === "number"
		)
	)
		return undefined;
	return {
		cardKey: item.cardKey,
		dueAt: item.dueAt as number,
		interval: item.interval as number,
		reviews: item.reviews as number,
		lapses: item.lapses as number,
		reviewedAt: item.reviewedAt as number,
		deleted: Boolean(item.deleted),
	};
}

function readReset(value: unknown, prefix: string): RemoteReset | undefined {
	if (typeof value === "number") return { prefix, resetAt: value };
	const item = unwrap(value);
	if (!isRecord(item) || typeof item.resetAt !== "number") return undefined;
	return { prefix, resetAt: item.resetAt };
}

export function parseOutbox(value: unknown): Outbox {
	if (!isRecord(value) || !isRecord(value.studies) || !isRecord(value.cards))
		return emptyOutbox();
	let rev = 0;
	const wrap = <T>(parsed: T): OutboxEntry<T> => ({ rev: ++rev, value: parsed });
	const studies: Record<string, OutboxEntry<RemoteStudy>> = {};
	for (const key of Object.keys(value.studies)) {
		const study = readStudy(value.studies[key]);
		if (study && study.studyId === key) studies[key] = wrap(study);
	}
	const cards: Record<string, OutboxEntry<RemoteCard>> = {};
	for (const key of Object.keys(value.cards)) {
		const card = readCard(value.cards[key]);
		if (card && card.cardKey === key) cards[key] = wrap(card);
	}
	const resets: Record<string, OutboxEntry<RemoteReset>> = {};
	if (isRecord(value.resets)) {
		for (const [prefix, raw] of Object.entries(value.resets)) {
			const reset = readReset(raw, prefix);
			if (reset) resets[prefix] = wrap(reset);
		}
	}
	const rawStats = unwrap(value.stats);
	const validStats =
		isRecord(rawStats) &&
		typeof rawStats.totalPoints === "number" &&
		typeof rawStats.streakDays === "number" &&
		typeof rawStats.lastDay === "string" &&
		typeof rawStats.updatedAt === "number";
	const stats = validStats ? wrap(rawStats as unknown as UserStats) : undefined;
	return { version: 1, rev, studies, cards, resets, ...(stats ? { stats } : {}) };
}
