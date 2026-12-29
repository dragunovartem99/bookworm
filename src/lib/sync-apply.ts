import { runTaskPool } from "./lichess-account";
import { mergeStudies } from "./merge";
import { withoutStudyProgress } from "./progress-reset";
import { fetchStudy } from "./study";
import type { CardProgress, Study } from "./types";

export function cardReviewMs(card?: CardProgress): number {
	return card ? Date.parse(card.lastReviewed ?? "") || Date.parse(card.due) || 0 : 0;
}

// Applies incoming progress only when it is at least as recent as what is
// currently local, preserving answers given while the network request ran.
function sameCard(a?: CardProgress, b?: CardProgress): boolean {
	if (!a || !b) return a === b;
	return (
		a.due === b.due &&
		a.interval === b.interval &&
		a.reviews === b.reviews &&
		a.lapses === b.lapses &&
		a.lastReviewed === b.lastReviewed
	);
}

export function mergeIncomingProgress({
	current,
	incoming,
}: {
	current: Record<string, CardProgress>;
	incoming: Record<string, CardProgress>;
}): Record<string, CardProgress> {
	let next: Record<string, CardProgress> | undefined;

	for (const [key, card] of Object.entries(incoming)) {
		if (cardReviewMs(card) < cardReviewMs(current[key])) continue;
		if (sameCard(current[key], card)) continue;

		next ??= { ...current };
		next[key] = card;
	}

	return next ?? current;
}

export function applyStudyRemovals({
	studies,
	progress,
	removeIds,
}: {
	studies: Study[];
	progress: Record<string, CardProgress>;
	removeIds: string[];
}): { studies: Study[]; progress: Record<string, CardProgress> } {
	const removed = new Set(removeIds);
	let nextProgress = progress;
	for (const id of removed) {
		nextProgress = withoutStudyProgress({ progress: nextProgress, studyId: id });
	}
	return { studies: studies.filter((s) => !removed.has(s.id)), progress: nextProgress };
}

// Downloads PGNs of studies known on other devices straight from Lichess.
export async function downloadMissingStudies({
	ids,
	accessToken,
	onDownloaded,
}: {
	ids: string[];
	accessToken: string;
	onDownloaded: (study: Study) => void;
}): Promise<void> {
	await runTaskPool({
		items: ids,
		concurrency: 3,
		run: async (id) => {
			const study = await fetchStudy({ input: id, accessToken: accessToken || undefined });
			onDownloaded(study);
		},
	});
}

export function upsertStudyInList({
	studies,
	incoming,
}: {
	studies: Study[];
	incoming: Study;
}): Study[] {
	const exists = studies.some((item) => item.id === incoming.id);
	if (exists) {
		return studies.map((item) =>
			item.id === incoming.id ? mergeStudies({ previous: item, incoming }) : item
		);
	}
	return [...studies, incoming];
}
