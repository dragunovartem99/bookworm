import { cardToRemote, putOutboxCard, putOutboxStats } from "./outbox";
import type { Outbox } from "./outbox";
import { cardReviewMs } from "./scheduler";
import { upsertLocalStudies } from "./study-edits";
import type { PersistedState } from "./types";

// Merges guest studies and newer guest card reviews into an account folder.
export function mergeGuestSnapshot({
	guest,
	account,
	now = Date.now(),
}: {
	guest: { state: PersistedState };
	account: { state: PersistedState; outbox: Outbox };
	now?: number;
}): { state: PersistedState; outbox: Outbox } {
	let state = account.state;
	let outbox = account.outbox;
	if (guest.state.studies.length > 0) {
		const merged = upsertLocalStudies({ state, outbox, incoming: guest.state.studies, now });
		state = { ...state, studies: merged.state.studies };
		outbox = merged.outbox;
	}

	const progress = { ...state.progress };
	for (const [key, guestCard] of Object.entries(guest.state.progress)) {
		const existing = progress[key];
		if (existing && cardReviewMs(existing) > cardReviewMs(guestCard)) continue;
		progress[key] = guestCard;
		outbox = putOutboxCard({ outbox, entry: cardToRemote({ cardKey: key, card: guestCard }) });
	}

	const stats =
		guest.state.stats && (!state.stats || guest.state.stats.updatedAt > state.stats.updatedAt)
			? guest.state.stats
			: state.stats;
	if (stats && stats !== state.stats) outbox = putOutboxStats({ outbox, stats });

	return { state: { ...state, progress, ...(stats ? { stats } : {}) }, outbox };
}
