import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, effectScope, reactive, ref } from "vue";

import { parseStudy } from "../lib/repertoire";
import type { CardProgress } from "../lib/types";
import { useQueue } from "./useQueue";

afterEach(() => vi.unstubAllGlobals());

describe("training queue", () => {
	it("formats the next review and supports forced early practice", () => {
		vi.stubGlobal("window", { setInterval: () => 1, clearInterval: () => {} });
		const study = parseStudy({
			id: "study001",
			url: "",
			pgn: "1. e4 e5 *",
			now: new Date(0),
		});
		const progress: CardProgress = {
			due: new Date(Date.now() + 86_400_000).toISOString(),
			interval: 1,
			reviews: 1,
			lapses: 0,
		};
		const scope = effectScope();
		const queue = scope.run(() =>
			useQueue({
				currentChapter: computed(() => study.chapters[0]),
				selectedColor: ref("white"),
				progressFor: () => progress,
			})
		)!;

		expect(queue.upcomingReviewText.value).not.toBe("");
		expect(queue.hasNextScheduledCard.value).toBe(false);
		expect(queue.nextCard({ force: true })).toBeDefined();
		expect(queue.stats.value).toMatchObject({ new: 0, dueReview: 0 });
		scope.stop();
	});

	it("immediately schedules a card failed after the queue was created", () => {
		vi.useFakeTimers();
		try {
			const start = new Date("2026-01-01T12:00:00.000Z");
			vi.setSystemTime(start);
			const stubWindow = { setInterval, clearInterval };
			vi.stubGlobal("window", stubWindow);
			const study = parseStudy({
				id: "study001",
				url: "",
				pgn: "1. e4 e5 2. Nf3 Nc6 *",
				now: new Date(0),
			});
			const progressMap = reactive(new Map<string, CardProgress>());
			const scope = effectScope();
			const queue = scope.run(() =>
				useQueue({
					currentChapter: computed(() => study.chapters[0]),
					selectedColor: ref("white"),
					progressFor: (card) => progressMap.get(card.move.id),
				})
			)!;

			vi.advanceTimersByTime(45_000);
			const failedAt = new Date();
			const failedCard = queue.cards.value[1]!;
			progressMap.set(failedCard.move.id, {
				due: failedAt.toISOString(),
				interval: 0,
				reviews: 1,
				lapses: 1,
				lastReviewed: failedAt.toISOString(),
			});

			expect(queue.hasNextScheduledCard.value).toBe(true);
			expect(queue.nextCard({ force: false })?.move.id).toBe(failedCard.move.id);
			expect(queue.nextCard({ force: true })?.move.id).toBe(failedCard.move.id);
			scope.stop();
		} finally {
			vi.useRealTimers();
		}
	});
});
