import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { chapterCards, parseStudy } from "../lib/repertoire";
import type { TrainingCard } from "../lib/types";
import { useTraining } from "./useTraining";

beforeEach(() => {
	vi.useFakeTimers();
	const store = new Map<string, string>();
	vi.stubGlobal("window", { setTimeout, clearTimeout });
	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => store.set(key, value),
	});
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function setup() {
	const study = parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) });
	const chapter = study.chapters[0]!;
	const cards = chapterCards({ chapter, color: "white" });
	const pool = { next: cards[0] as TrainingCard | undefined };
	const nextCard = vi
		.fn<({ force }: { force: boolean }) => TrainingCard | undefined>()
		.mockImplementation(({ force }) => (force ? cards[0] : pool.next));
	const training = useTraining({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		cards: computed(() => cards),
		reviewMove: () => {},
		isMoveNew: () => false,
		hasUnseenMoves: () => false,
		nextCard,
	});

	return { training, card: cards[0]!, pool, nextCard };
}

describe("useTraining line continuation and summary", () => {
	it("plays the variation out to its end with opponent replies instead of stopping after one move", async () => {
		const { training, card, nextCard } = setup();
		expect(training.currentPosition.value?.id).toBe(card.position.id);

		training.playMove({ from: card.move.from, to: card.move.to });
		expect(training.currentPosition.value?.fen).toBe(card.move.fen);

		await vi.advanceTimersByTimeAsync(500);

		// Opponent answered with e5; user is still on the same variation at Nf3, not jumped away.
		expect(training.currentPosition.value?.path.map((move) => move.san)).toEqual(["e4", "e5"]);
		expect(nextCard).toHaveBeenCalledTimes(1);

		const nf3 = training.currentPosition.value!.moves[0]!;
		training.playMove({ from: nf3.from, to: nf3.to });
		await vi.advanceTimersByTimeAsync(500);

		expect(training.status.value).toBe("complete");
		expect(nextCard).toHaveBeenCalledTimes(1);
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
		const { training, pool, nextCard } = setup();

		pool.next = undefined;
		training.nextCard();
		expect(training.status.value).toBe("caughtUp");

		training.practiceAnyway();
		expect(nextCard).toHaveBeenLastCalledWith({ force: true });
		expect(training.status.value).toBe("ready");

		pool.next = undefined;
		training.status.value = "complete";
		training.nextCard();
		expect(training.status.value).toBe("caughtUp");
		expect(nextCard).toHaveBeenLastCalledWith({ force: false });
	});
});
