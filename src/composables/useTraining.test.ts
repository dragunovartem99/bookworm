import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { parseStudy } from "../lib/repertoire";
import type { TrainingCard } from "../lib/types";
import { useTraining } from "./useTraining";

afterEach(() => vi.unstubAllGlobals());

function setup() {
	vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {} });
	const study = parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) });
	const chapter = study.chapters[0]!;
	const position = {
		id: "e4",
		fen: "after-e4",
		moves: chapter.moves[0]!.children,
		path: [chapter.moves[0]!],
		branchLevel: 0,
	};
	const card: TrainingCard = { position, move: position.moves[0]!, order: 0 };
	const pool = { next: card as TrainingCard | undefined };
	const nextCard = vi
		.fn<({ force }: { force: boolean }) => TrainingCard | undefined>()
		.mockImplementation(({ force }) => (force ? card : pool.next));
	const training = useTraining({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		cards: computed(() => [card]),
		reviewMove: () => {},
		isMoveNew: () => false,
		hasUnseenMoves: () => false,
		eligibleMoves: () => position.moves,
		nextCard,
	});

	return { training, card, pool, nextCard };
}

describe("useTraining nextCard and practiceAnyway", () => {
	it("lands on the caught-up summary without forcing when scheduled work runs out", () => {
		const { training, pool, nextCard } = setup();
		expect(training.status.value).toBe("ready");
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
		expect(training.currentPosition.value?.id).toBe("e4");

		pool.next = undefined;
		training.status.value = "complete";
		training.nextCard();
		expect(training.status.value).toBe("caughtUp");
		expect(nextCard).toHaveBeenLastCalledWith({ force: false });
	});
});
