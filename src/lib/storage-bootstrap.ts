import { makeBackup, mergeLegacyPlanIntoMaps } from "./legacy-plan-merge";
import { planLegacyImport } from "./legacy-storage-import";
import type { LocalBatch, LocalDbSnapshot } from "./local-db";
import { parseStateValue } from "./storage";
import { parseStoredSync } from "./sync-storage";
import type { StoredSync } from "./sync-types";
import type { PersistedState } from "./types";
import { ACTIVE_USER_META_KEY } from "./user-storage";

const MIGRATION_META_KEY = "migratedLocalStorageV1";

export type StorageBootstrap = {
	states: Map<string, PersistedState>;
	syncs: Map<string, StoredSync>;
	activeUser: string | null;
	tokenOwnerToSet: string | null;
	clearSessionToken: boolean;
	consumedKeys: string[];
	batch: LocalBatch;
};

function collectExisting(
	snapshot: LocalDbSnapshot,
	putBackups: NonNullable<LocalBatch["putBackups"]>
) {
	const states = new Map<string, PersistedState>();
	const syncs = new Map<string, StoredSync>();
	for (const record of snapshot.states) {
		try {
			states.set(record.key, parseStateValue(record.state));
		} catch {
			putBackups.push(
				makeBackup({
					originalKey: record.key,
					raw: JSON.stringify(record.state),
					reason: "invalid IDB state",
				})
			);
		}
	}
	for (const raw of snapshot.syncs) {
		const parsed = parseStoredSync(raw);
		if (parsed) syncs.set(parsed.user.id, parsed);
	}
	return { states, syncs };
}

function isLiveSession(record?: StoredSync): boolean {
	return Boolean(record?.sessionToken) && (record?.sessionExpiresAt ?? 0) * 1000 > Date.now();
}

export function buildStorageBootstrap(
	snapshot: LocalDbSnapshot,
	legacySource: Map<string, string>
): StorageBootstrap {
	const putBackups: NonNullable<LocalBatch["putBackups"]> = [];
	const { states, syncs } = collectExisting(snapshot, putBackups);
	const metaActive = snapshot.meta.get(ACTIVE_USER_META_KEY);
	let active = typeof metaActive === "string" ? metaActive : null;
	let tokenOwner: string | null = null;
	let consumedKeys: string[] = [];
	let putStates: NonNullable<LocalBatch["putStates"]> = [];

	if (snapshot.meta.get(MIGRATION_META_KEY) !== true) {
		const plan = planLegacyImport(legacySource);
		consumedKeys = plan.consumedKeys;
		tokenOwner = plan.tokenOwnerToSet;
		if (plan.activeUserId !== null || active === null) active = plan.activeUserId;
		const merged = mergeLegacyPlanIntoMaps(plan, states, syncs);
		putStates = merged.putStates;
		putBackups.push(...merged.putBackups);
	}

	const clearSessionToken = Boolean(active) && !isLiveSession(syncs.get(active ?? ""));
	if (clearSessionToken) {
		active = null;
		tokenOwner = null;
	}
	return {
		states,
		syncs,
		activeUser: active,
		tokenOwnerToSet: tokenOwner,
		clearSessionToken,
		consumedKeys,
		batch: {
			putStates,
			putBackups,
			putMeta: [
				[MIGRATION_META_KEY, true],
				[ACTIVE_USER_META_KEY, active],
			],
		},
	};
}
