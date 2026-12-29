import type { LegacyImportPlan, RawBackupInput } from "./legacy-storage-import";
import type { LocalBatch } from "./local-db";
import { parseStateValue } from "./storage";
import { parseStoredSync } from "./sync-storage";
import type { StoredSync } from "./sync-types";
import type { PersistedState } from "./types";

type ParseOutcome<T> = { value: T } | { backup: RawBackupInput };

function tryParseJson<T>(key: string, raw: string, parse: (value: unknown) => T): ParseOutcome<T> {
	try {
		return { value: parse(JSON.parse(raw)) };
	} catch {
		return { backup: { originalKey: key, raw, reason: "unreadable legacy JSON or schema" } };
	}
}

export function makeBackup(entry: RawBackupInput) {
	const now = new Date();
	return {
		id: `${entry.originalKey}:${now.getTime()}:${Math.random()}`,
		...entry,
		savedAt: now.toISOString(),
	};
}

function parseLegacySync(value: unknown): StoredSync {
	const parsed = parseStoredSync(value);
	if (!parsed) throw new Error("Invalid sync record");
	return parsed;
}

export function mergeLegacyPlanIntoMaps(
	plan: LegacyImportPlan,
	states: Map<string, PersistedState>,
	syncs: Map<string, StoredSync>
): {
	putStates: NonNullable<LocalBatch["putStates"]>;
	putBackups: NonNullable<LocalBatch["putBackups"]>;
} {
	const putStates: NonNullable<LocalBatch["putStates"]> = [];
	const putBackups: NonNullable<LocalBatch["putBackups"]> = [];

	for (const [key, raw] of plan.rawStates) {
		const outcome = tryParseJson(key, raw, parseStateValue);
		if ("backup" in outcome) putBackups.push(makeBackup(outcome.backup));
		else if (!states.has(key)) {
			states.set(key, outcome.value);
			putStates.push({ key, state: outcome.value });
		}
	}
	for (const [userId, raw] of plan.rawSyncs) {
		const outcome = tryParseJson(userId, raw, parseLegacySync);
		if ("backup" in outcome) putBackups.push(makeBackup(outcome.backup));
		else if (!syncs.has(userId)) syncs.set(userId, outcome.value);
	}
	for (const entry of plan.extraBackups) putBackups.push(makeBackup(entry));
	return { putStates, putBackups };
}
