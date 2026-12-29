// One-time bridge for IDB sync records written before version 3 (mirror-based sync).
// Converts the last server-confirmed mirror into explicit outbox entries so unpushed
// local edits, resets and removals are still uploaded — and nothing is inferred later.
import { sameRemoteCard, cardToRemote, emptyOutbox, putOutboxCard, putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import { studyTitle, studyUpdatedMs } from "./study-updates";
import type { RemoteCard, StoredSync, SyncUser } from "./sync-types";
import type { CardProgress, PersistedState } from "./types";

type LegacySyncedStudy = {
	title?: unknown;
	color?: unknown;
	chapterId?: unknown;
	updatedAt?: number;
};

export function migrateLegacySyncRecord(
	raw: unknown,
	state: PersistedState,
	now = Date.now()
): { sync: StoredSync; outbox: Outbox } | null {
	if (typeof raw !== "object" || raw === null) return null;
	const record = raw as Record<string, unknown>;
	const user = record.user as Partial<SyncUser> | undefined;
	if ((record.version !== 1 && record.version !== 2) || typeof user?.id !== "string" || !user.id)
		return null;

	const rawCards = (record.syncedProgress ?? {}) as Record<string, Record<string, unknown>>;
	const rawStudies = (record.syncedStudies ?? {}) as Record<string, LegacySyncedStudy>;
	const syncedProgress: Record<string, RemoteCard> = {};
	let outbox = emptyOutbox();

	for (const [key, entry] of Object.entries(rawCards)) {
		if (!entry || typeof entry !== "object") continue;
		const card = (
			"dueAt" in entry ? entry : legacyCardToRemote(key, entry as unknown as CardProgress)
		) as RemoteCard;
		syncedProgress[key] = card;
	}

	for (const [key, card] of Object.entries(state.progress)) {
		const remote = cardToRemote(key, card);
		const prev = syncedProgress[key];
		if (!prev || prev.deleted || !sameRemoteCard(prev, remote))
			outbox = putOutboxCard(outbox, remote);
	}
	for (const [key, prev] of Object.entries(syncedProgress)) {
		if (!prev.deleted && !(key in state.progress)) {
			outbox = putOutboxCard(outbox, {
				...prev,
				deleted: true,
				reviewedAt: Math.max(now, prev.reviewedAt + 1),
			});
		}
	}

	const localIds = new Set(state.studies.map((s) => s.id));
	for (const study of state.studies) {
		const prev = rawStudies[study.id];
		const title = studyTitle(study);
		if (!prev || prev.title !== title) {
			outbox = putOutboxStudy(outbox, {
				studyId: study.id,
				title,
				color: typeof prev?.color === "string" ? prev.color : "white",
				chapterId: "",
				deleted: false,
				updatedAt: studyUpdatedMs(study) || now,
			});
		}
	}
	for (const [studyId, prev] of Object.entries(rawStudies)) {
		if (localIds.has(studyId) || !prev) continue;
		const updatedAt = Number(prev.updatedAt) || 0;
		outbox = putOutboxStudy(outbox, {
			studyId,
			title: String(prev.title ?? studyId),
			color: "white",
			chapterId: "",
			deleted: true,
			updatedAt: Math.max(now, updatedAt + 1),
		});
	}

	const rawStats = record.syncedStats as PersistedState["stats"];
	if (state.stats && (!rawStats || state.stats.updatedAt !== rawStats.updatedAt))
		outbox.stats = state.stats;

	const sync: StoredSync = {
		version: 3,
		user: { id: user.id, username: String(user.username ?? user.id) },
		sessionToken: String(record.sessionToken ?? ""),
		sessionExpiresAt: Number(record.sessionExpiresAt ?? 0),
		cursor: Number(record.cursor ?? 0),
	};
	if (typeof record.epoch === "string" && record.epoch) sync.epoch = record.epoch;
	return { sync, outbox };
}

function legacyCardToRemote(key: string, value: CardProgress): RemoteCard {
	const reviewedAt = Date.parse(value.lastReviewed ?? "") || Date.parse(value.due) || 0;
	return {
		cardKey: key,
		dueAt: Date.parse(value.due) || reviewedAt,
		interval: value.interval,
		reviews: value.reviews,
		lapses: value.lapses,
		reviewedAt,
		deleted: false,
	};
}
