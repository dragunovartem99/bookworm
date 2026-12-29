import {
	decodeSuffix,
	LEGACY_ACTIVE_KEY,
	LEGACY_STATE_KEY,
	LEGACY_SYNC_KEY,
	MIGRATED_FLAG,
	USER_STATE_PREFIX,
	USER_SYNC_PREFIX,
} from "./legacy-storage-keys";
import type { LegacyImportPlan, RawBackupInput } from "./legacy-storage-types";
import type { StoredSync } from "./sync-types";

export type { LegacyImportPlan, RawBackupInput } from "./legacy-storage-types";

type LegacySession = {
	liveUserId: string | null;
	storedUserId: string | null;
	syncRaw: string | null;
	syncRawValid: boolean;
};

function emptySession(overrides: Partial<LegacySession> = {}): LegacySession {
	return {
		liveUserId: null,
		storedUserId: null,
		syncRaw: null,
		syncRawValid: true,
		...overrides,
	};
}

function readLegacySession(raw: string | undefined, now: number): LegacySession {
	if (!raw) return emptySession();
	try {
		const parsed = JSON.parse(raw) as Partial<
			Pick<StoredSync, "user" | "sessionToken" | "sessionExpiresAt">
		>;
		const userId = parsed.user?.id ?? null;
		const live = Boolean(
			userId && parsed.sessionToken && (parsed.sessionExpiresAt ?? 0) * 1000 > now
		);
		return emptySession({
			liveUserId: live ? userId : null,
			storedUserId: userId,
			syncRaw: userId ? raw : null,
		});
	} catch {
		return emptySession({ syncRaw: raw, syncRawValid: false });
	}
}

function collectFolderEntries(
	source: Map<string, string>,
	rawStates: Map<string, string>,
	rawSyncs: Map<string, string>
) {
	for (const [key, value] of source) {
		if (key.startsWith(USER_STATE_PREFIX)) {
			const userId = decodeSuffix(key, USER_STATE_PREFIX);
			if (userId && !rawStates.has(`user:${userId}`)) rawStates.set(`user:${userId}`, value);
		}
		if (key.startsWith(USER_SYNC_PREFIX)) {
			const userId = decodeSuffix(key, USER_SYNC_PREFIX);
			if (userId && !rawSyncs.has(userId)) rawSyncs.set(userId, value);
		}
	}
}

export function planLegacyImport(source: Map<string, string>, now = Date.now()): LegacyImportPlan {
	const rawStates = new Map<string, string>();
	const rawSyncs = new Map<string, string>();
	const extraBackups: RawBackupInput[] = [];
	const session =
		source.get(MIGRATED_FLAG) === "1"
			? emptySession()
			: readLegacySession(source.get(LEGACY_SYNC_KEY), now);

	if (session.storedUserId && session.syncRaw)
		rawSyncs.set(session.storedUserId, session.syncRaw);
	if (session.syncRaw && !session.syncRawValid) {
		extraBackups.push({
			originalKey: LEGACY_SYNC_KEY,
			raw: session.syncRaw,
			reason: "invalid JSON",
		});
	}
	if (session.liveUserId && source.has(LEGACY_STATE_KEY)) {
		rawStates.set(`user:${session.liveUserId}`, source.get(LEGACY_STATE_KEY)!);
	}
	collectFolderEntries(source, rawStates, rawSyncs);
	if (source.has(LEGACY_STATE_KEY) && !session.liveUserId) {
		rawStates.set("guest", source.get(LEGACY_STATE_KEY)!);
	}
	return {
		rawStates,
		rawSyncs,
		extraBackups,
		activeUserId: session.liveUserId ?? source.get(LEGACY_ACTIVE_KEY) ?? null,
		tokenOwnerToSet: session.liveUserId,
		consumedKeys: [...source.keys()],
	};
}

export { readLegacyLocalStorage } from "./legacy-storage-keys";
