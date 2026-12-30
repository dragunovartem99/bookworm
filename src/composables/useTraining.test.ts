import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { chapterCards, parseStudy } from "../lib/repertoire";
import type { RepertoireMove, TrainingCard } from "../lib/types";
import { useTraining } from "./useTraining";

afterEach(() => vi.unstubAllGlobals());

function setup() {
	const study = parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) });
	const chapter = study.chapters[0]!;
	const cards = chapterCards({ chapter, color: "white" });
	const pool = { next: cards[0] as TrainingCard | undefined };
	const nextCard = vi
		.fn<({ force }: { force: boolean }) => TrainingCard | undefined>()
		.mockImplementation(({ force }) => (force ? cards[0] : pool.next));
	const reviews: { move: RepertoireMove; result: string }[] = [];
	const training = useTraining({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		cards: computed(() => cards),
		reviewMove: (review) => reviews.push(review),
		isMoveNew: () => false,
		nextCard,
	});

	return { training, card: cards[0]!, pool, nextCard, reviews, chapter };
}

describe("useTraining nextCard and practiceAnyway", () => {
	it("stops at the target move without continuing down opponent variations", () => {
		const { training, card, pool } = setup();
		expect(training.status.value).toBe("ready");
		expect(training.targetMove.value?.id).toBe(card.move.id);

		pool.next = undefined;
		training.playMove({ from: card.move.from, to: card.move.to });

		expect(training.status.value).toBe("caughtUp");
		expect(training.currentPosition.value?.id).toBe(card.position.id);
		expect(training.currentPosition.value?.fen).toBe(card.position.fen);
	});

	it("lands on the caught-up summary without forcing when scheduled work runs out", () => {
		const { training, pool, nextCard } = setup();
		const finished = training.currentPosition.value;

		pool.next = undefined;
		training.nextCard();

		expect(training.status.value).toBe("caughtUp");
		expect(nextCard).toHaveBeenLastCalledWith({ force: false });
		expect(training.currentPosition.value).toBe(finished);
	});

	it("practices one extra card at a time without hidden endless chaining", () => {
		const { training, card, pool, nextCard } = setup();

		pool.next = undefined;
		training.nextCard();
		expect(training.status.value).toBe("caughtUp");

		training.practiceAnyway();
		expect(nextCard).toHaveBeenLastCalledWith({ force: true });
		expect(training.status.value).toBe("ready");
		expect(training.currentPosition.value?.id).toBe(card.position.id);

		pool.next = undefined;
		training.nextCard();
		expect(training.status.value).toBe("caughtUp");
		expect(nextCard).toHaveBeenLastCalledWith({ force: false });
	});
});
