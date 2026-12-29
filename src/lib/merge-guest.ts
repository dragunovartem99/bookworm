import { cardToRemote, putOutboxCard } from "./outbox";
import type { Outbox } from "./outbox";
import { cardReviewMs } from "./scheduler";
import { upsertLocalStudies } from "./study-edits";
import type { PersistedState } from "./types";

// Merges guest studies and newer guest card reviews into an account folder.
// Guest folder on disk stays untouched as a local backup.
export function mergeGuestSnapshot({
	guest,
	account,
}: {
	guest: { state: PersistedState };
	account: { state: PersistedState; outbox: Outbox };
}): { state: PersistedState; outbox: Outbox } {
	let state = account.state;
	let outbox = account.outbox;
	if (guest.state.studies.length > 0) {
		const merged = upsertLocalStudies({ state, outbox, incoming: guest.state.studies });
		state = { ...state, studies: merged.state.studies };
		outbox = merged.outbox;
	}

	const progress = { ...state.progress };
	for (const [key, guestCard] of Object.entries(guest.state.progress)) {
		const existing = progress[key];
		if (existing && cardReviewMs(existing) > cardReviewMs(guestCard)) continue;
		progress[key] = guestCard;
		outbox = putOutboxCard(outbox, cardToRemote(key, guestCard));
	}

	const stats =
		guest.state.stats && (!state.stats || guest.state.stats.updatedAt > state.stats.updatedAt)
			? guest.state.stats
			: state.stats;
	if (stats && stats !== state.stats) outbox = { ...outbox, stats };

	return { state: { ...state, progress, ...(stats ? { stats } : {}) }, outbox };
}
