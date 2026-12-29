import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, effectScope, ref } from "vue";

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
});
