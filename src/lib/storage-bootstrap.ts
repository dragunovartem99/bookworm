import { migrateLegacySyncRecord } from "./legacy-sync-migration";
import type { BackupRecord, LocalBatch, LocalDbSnapshot, LocalStateRecord } from "./local-db";
import type { Outbox } from "./outbox";
import { emptyOutbox } from "./outbox";
import { emptyState, parseOutbox, parseStateValue } from "./storage";
import { protectStateKey } from "./storage-persistence";
import { isSyncRecordV3 } from "./sync-storage";
import type { StoredSync } from "./sync-types";
import { ACTIVE_USER_META_KEY, folderKey } from "./user-storage";

function mergeOutboxes(base: Outbox, extra: Outbox): Outbox {
	return {
		studies: { ...base.studies, ...extra.studies },
		cards: { ...base.cards, ...extra.cards },
		...(extra.stats ? { stats: extra.stats } : base.stats ? { stats: base.stats } : {}),
	};
}

function isLiveSession(record?: StoredSync): boolean {
	return Boolean(record?.sessionToken) && (record?.sessionExpiresAt ?? 0) * 1000 > Date.now();
}

function collectStates(snapshot: LocalDbSnapshot, now: number) {
	const records = new Map<string, LocalStateRecord>();
	const dirtyKeys = new Set<string>();
	const putBackups: BackupRecord[] = [];
	for (const record of snapshot.states) {
		try {
			const outbox = parseOutbox(record.outbox) ?? emptyOutbox();
			records.set(record.key, {
				key: record.key,
				state: parseStateValue(record.state),
				outbox,
			});
			if (!record.outbox) dirtyKeys.add(record.key);
		} catch {
			protectStateKey(record.key);
			putBackups.push({
				id: `${record.key}:${now}:${Math.random()}`,
				originalKey: record.key,
				raw: JSON.stringify(record.state),
				reason: "unreadable IDB state",
				savedAt: new Date(now).toISOString(),
			});
		}
	}
	return { records, dirtyKeys, putBackups };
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
	const { records, dirtyKeys, putBackups } = collectStates(snapshot, now);
	const syncs = new Map<string, StoredSync>();
	const putSyncs: StoredSync[] = [];

	for (const raw of snapshot.syncs) {
		if (isSyncRecordV3(raw)) {
			syncs.set(raw.user.id, raw);
			continue;
		}
		const userId = (raw as { user?: { id?: unknown } })?.user?.id;
		if (typeof userId !== "string") continue;
		const key = folderKey(userId);
		const existing = records.get(key);
		const migrated = migrateLegacySyncRecord(raw, existing?.state ?? emptyState(), now);
		if (!migrated) continue;
		syncs.set(userId, migrated.sync);
		putSyncs.push(migrated.sync);
		records.set(key, {
			key,
			state: existing?.state ?? emptyState(),
			outbox: mergeOutboxes(migrated.outbox, existing?.outbox ?? emptyOutbox()),
		});
		dirtyKeys.add(key);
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
		batch: { putStates, putSyncs, putBackups, putMeta: [[ACTIVE_USER_META_KEY, active]] },
	};
}
