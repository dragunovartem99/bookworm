import { emptyOutbox } from "./outbox";
import type { Outbox, OutboxEntry } from "./outbox";
import { isRecord, readCard, readReset, readStats, readStudy } from "./outbox-validators";

function readEntry<T>(
	raw: unknown,
	parseValue: (value: unknown) => T | undefined
): OutboxEntry<T> | undefined {
	if (
		!isRecord(raw) ||
		typeof raw.rev !== "number" ||
		!Number.isInteger(raw.rev) ||
		raw.rev < 1
	) {
		return undefined;
	}
	const value = parseValue(raw.value);
	if (!value) return undefined;
	return { rev: raw.rev, value };
}

function readEntries<T>(
	raw: unknown,
	keyOf: (value: T) => string,
	parseValue: (value: unknown) => T | undefined
): { entries: Record<string, OutboxEntry<T>>; maxRev: number } {
	const entries: Record<string, OutboxEntry<T>> = {};
	let maxRev = 0;
	if (!isRecord(raw)) return { entries, maxRev };

	for (const [key, item] of Object.entries(raw)) {
		const entry = readEntry(item, parseValue);
		if (!entry || keyOf(entry.value) !== key) continue;
		entries[key] = entry;
		maxRev = Math.max(maxRev, entry.rev);
	}
	return { entries, maxRev };
}

export function parseOutbox(value: unknown): Outbox {
	if (!isRecord(value) || !isRecord(value.studies) || !isRecord(value.cards))
		return emptyOutbox();

	const studies = readEntries(value.studies, (s) => s.studyId, readStudy);
	const cards = readEntries(value.cards, (c) => c.cardKey, readCard);
	const resets = readEntries(value.resets, (r) => r.prefix, readReset);
	const statsEntry = readEntry(value.stats, readStats);
	const baseRev = typeof value.rev === "number" && Number.isInteger(value.rev) ? value.rev : 0;

	return {
		version: 1,
		rev: Math.max(baseRev, studies.maxRev, cards.maxRev, resets.maxRev, statsEntry?.rev ?? 0),
		studies: studies.entries,
		cards: cards.entries,
		resets: resets.entries,
		...(statsEntry ? { stats: statsEntry } : {}),
	};
}
