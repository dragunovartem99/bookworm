import type { RemoteCard, RemoteReset, RemoteStudy } from "./sync-types";
import type { UserStats } from "./types";

export { cardToRemote, cardTombstone, remoteToCard, sameRemoteCard } from "./card-wire";

export type OutboxEntry<T> = { rev: number; value: T };

export type Outbox = {
	version: 1;
	rev: number;
	studies: Record<string, OutboxEntry<RemoteStudy>>;
	cards: Record<string, OutboxEntry<RemoteCard>>;
	resets: Record<string, OutboxEntry<RemoteReset>>;
	stats?: OutboxEntry<UserStats>;
};

export const MAX_CARD_KEY_LENGTH = 2048;

export function emptyOutbox(): Outbox {
	return { version: 1, rev: 0, studies: {}, cards: {}, resets: {} };
}

export function putOutboxCard({ outbox, entry }: { outbox: Outbox; entry: RemoteCard }): Outbox {
	if (entry.cardKey.length > MAX_CARD_KEY_LENGTH) return outbox;
	const rev = outbox.rev + 1;
	return {
		...outbox,
		rev,
		cards: { ...outbox.cards, [entry.cardKey]: { rev, value: entry } },
	};
}

export function putOutboxStudy({ outbox, entry }: { outbox: Outbox; entry: RemoteStudy }): Outbox {
	const rev = outbox.rev + 1;
	return {
		...outbox,
		rev,
		studies: { ...outbox.studies, [entry.studyId]: { rev, value: entry } },
	};
}

export function putOutboxReset({ outbox, entry }: { outbox: Outbox; entry: RemoteReset }): Outbox {
	const rev = outbox.rev + 1;
	return {
		...outbox,
		rev,
		resets: { ...outbox.resets, [entry.prefix]: { rev, value: entry } },
	};
}

export function putOutboxStats({ outbox, stats }: { outbox: Outbox; stats: UserStats }): Outbox {
	const rev = outbox.rev + 1;
	return { ...outbox, rev, stats: { rev, value: stats } };
}

export function removeOutboxCards({
	outbox,
	keep,
}: {
	outbox: Outbox;
	keep: (key: string, value: RemoteCard) => boolean;
}): Outbox {
	const cards = Object.fromEntries(
		Object.entries(outbox.cards).filter(([key, entry]) => keep(key, entry.value))
	);
	return Object.keys(cards).length === Object.keys(outbox.cards).length
		? outbox
		: { ...outbox, cards };
}

export function dropOutboxStudyCards(outbox: Outbox, studyId: string): Outbox {
	const prefix = `${studyId}:`;
	return removeOutboxCards({ outbox, keep: (key) => !key.startsWith(prefix) });
}
