import { computed, onScopeDispose, ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { getQueueStats, pickNextCard } from "../lib/queue";
import { chapterCards } from "../lib/repertoire";
import { nextDue } from "../lib/scheduler";
import type { BoardColor, CardProgress, Chapter, TrainingCard } from "../lib/types";

export function useQueue({
	currentChapter,
	selectedColor,
	progressFor,
}: {
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	progressFor: (card: TrainingCard) => CardProgress | undefined;
}) {
	const now = ref(new Date());
	const clock = window.setInterval(() => (now.value = new Date()), 60_000);
	onScopeDispose(() => window.clearInterval(clock));

	const cards = computed(() =>
		currentChapter.value
			? chapterCards({ chapter: currentChapter.value, color: selectedColor.value })
			: []
	);
	const stats = computed(() =>
		getQueueStats({ cards: cards.value, progressFor, now: now.value })
	);
	const upcomingReviewText = computed(() => {
		const progress = cards.value.flatMap((card) => {
			const value = progressFor(card);
			return value ? [value] : [];
		});
		const upcoming = nextDue({ cards: progress, now: now.value });
		if (!upcoming) return "";

		return new Intl.DateTimeFormat(i18n.global.locale.value, {
			day: "numeric",
			month: "short",
			hour: "numeric",
			minute: "2-digit",
		}).format(upcoming);
	});

	const nextCard = ({ force }: { force: boolean }) =>
		pickNextCard({ cards: cards.value, progressFor, force, now: now.value });

	// Mirrors nextCard({ force: false }) so summary actions never bounce back.
	const hasNextScheduledCard = computed(() => nextCard({ force: false }) !== undefined);

	return { cards, stats, upcomingReviewText, hasNextScheduledCard, nextCard };
}
