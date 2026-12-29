import type { Outbox, OutboxEntry } from "./outbox";
import type { RemoteCard, RemoteReset, RemoteStudy } from "./sync-types";
import type { UserStats } from "./types";

export type SentBatch = {
	studies: Record<string, OutboxEntry<RemoteStudy>>;
	cards: Record<string, OutboxEntry<RemoteCard>>;
	resets: Record<string, OutboxEntry<RemoteReset>>;
	stats?: OutboxEntry<UserStats>;
};

function ackMap<T>(
	current: Record<string, OutboxEntry<T>>,
	sent: Record<string, OutboxEntry<T>>
): Record<string, OutboxEntry<T>> {
	const next = { ...current };
	for (const [key, entry] of Object.entries(sent)) {
		if (next[key]?.rev === entry.rev) delete next[key];
	}
	return next;
}

// Clears only entries that were not replaced by a newer local edit in flight.
export function ackSentEntries({ outbox, sent }: { outbox: Outbox; sent: SentBatch }): Outbox {
	const stats = outbox.stats;
	const statsAcked = stats && sent.stats && stats.rev === sent.stats.rev;
	return {
		version: 1,
		rev: outbox.rev,
		studies: ackMap(outbox.studies, sent.studies),
		cards: ackMap(outbox.cards, sent.cards),
		resets: ackMap(outbox.resets, sent.resets),
		...(stats && !statsAcked ? { stats } : {}),
	};
}
