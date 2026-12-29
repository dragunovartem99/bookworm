import type { BackupRecord, LocalBatch, LocalDbSnapshot, LocalStateRecord } from "./local-db";
import { parseOutbox, parseStateValue } from "./storage";
import { protectStateKey } from "./storage-persistence";
import { isSyncRecordV3 } from "./sync-storage";
import type { StoredSync } from "./sync-types";
import { ACTIVE_USER_META_KEY } from "./user-storage";

function isLiveSession(record?: StoredSync): boolean {
	return Boolean(record?.sessionToken) && (record?.sessionExpiresAt ?? 0) * 1000 > Date.now();
}

export function buildStorageBootstrap(
	snapshot: LocalDbSnapshot,
	now = Date.now()
): {
	records: Map<string, LocalStateRecord>;
	syncs: Map<string, StoredSync>;
	active: string | null;
	batch: LocalBatch;
} {
	const records = new Map<string, LocalStateRecord>();
	const dirtyKeys = new Set<string>();
	const putBackups: BackupRecord[] = [];

	for (const record of snapshot.states) {
		try {
			const state = parseStateValue(record.state);
			const outbox = parseOutbox(record.outbox);
			records.set(record.key, { key: record.key, state, outbox });
			const hasCurrentOutbox =
				typeof record.outbox === "object" &&
				record.outbox !== null &&
				(record.outbox as { version?: unknown }).version === 1;
			if (!hasCurrentOutbox) dirtyKeys.add(record.key);
		} catch {
			protectStateKey(record.key);
			putBackups.push({
				id: `${record.key}:${now}:${Math.random()}`,
				originalKey: record.key,
				raw: JSON.stringify({ state: record.state, outbox: record.outbox }),
				reason: "unreadable IDB state",
				savedAt: new Date(now).toISOString(),
			});
		}
	}

	const syncs = new Map<string, StoredSync>();
	for (const raw of snapshot.syncs) {
		if (isSyncRecordV3(raw)) syncs.set(raw.user.id, raw);
	}

	const putStates = [...dirtyKeys]
		.map((key) => records.get(key))
		.filter((r): r is LocalStateRecord => r !== undefined);
	const metaActive = snapshot.meta.get(ACTIVE_USER_META_KEY);
	let active = typeof metaActive === "string" ? metaActive : null;
	if (active && !isLiveSession(syncs.get(active))) active = null;

	return {
		records,
		syncs,
		active,
		batch: { putStates, putBackups, putMeta: [[ACTIVE_USER_META_KEY, active]] },
	};
}
