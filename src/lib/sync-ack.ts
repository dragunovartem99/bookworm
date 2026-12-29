import { sameRemoteCard } from "./outbox";
import type { Outbox } from "./outbox";
import type { SyncPush } from "./sync-types";

// Clears pushed entries from the outbox unless they were edited again in flight.
export function ackSentEntries({
	outbox,
	sent,
}: {
	outbox: Outbox;
	sent: Pick<SyncPush, "studies" | "progress" | "stats">;
}): Outbox {
	const cards = { ...outbox.cards };
	for (const item of sent.progress) {
		const cur = cards[item.cardKey];
		if (cur && sameRemoteCard(cur, item)) delete cards[item.cardKey];
	}

	const studies = { ...outbox.studies };
	for (const item of sent.studies) {
		const cur = studies[item.studyId];
		if (
			cur &&
			cur.updatedAt === item.updatedAt &&
			cur.title === item.title &&
			cur.deleted === item.deleted
		) {
			delete studies[item.studyId];
		}
	}

	const next: Outbox = { studies, cards, ...(outbox.resets ? { resets: outbox.resets } : {}) };
	const stats = outbox.stats;
	const ackedStats =
		stats &&
		sent.stats &&
		stats.updatedAt === sent.stats.updatedAt &&
		stats.totalPoints === sent.stats.totalPoints;
	return !stats || ackedStats ? next : { ...next, stats };
}
