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
	const nextCard = vi
		.fn<({ force }: { force: boolean }) => TrainingCard | undefined>()
		.mockReturnValueOnce(card)
		.mockReturnValueOnce(undefined)
		.mockReturnValueOnce(card)
		.mockReturnValueOnce(undefined)
		.mockReturnValue(card);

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
	return { training, nextCard };
}

describe("useTraining nextCard and practiceAnyway", () => {
	it("lands on the caught-up summary when scheduled due work runs out", () => {
		const { training } = setup();
		expect(training.status.value).toBe("ready");

		training.nextCard();

		expect(training.status.value).toBe("caughtUp");
	});

	it("chains extra practice cards without bouncing back to caughtUp", () => {
		const { training } = setup();
		training.nextCard();
		expect(training.status.value).toBe("caughtUp");

		training.practiceAnyway();
		expect(training.status.value).toBe("ready");

		training.nextCard();

		expect(training.status.value).not.toBe("caughtUp");
		expect(training.currentPosition.value?.id).toBe("e4");
	});
});
