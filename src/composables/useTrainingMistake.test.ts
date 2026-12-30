import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { pickNextCard } from "../lib/queue";
import { chapterCards, parseStudy } from "../lib/repertoire";
import { reviewCard } from "../lib/scheduler";
import type { CardProgress } from "../lib/types";
import { useTraining } from "./useTraining";

afterEach(() => vi.unstubAllGlobals());

function setup() {
	vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {} });
	vi.stubGlobal("window", { setTimeout: () => 1, clearTimeout: () => {} });
	const study = parseStudy({
		id: "study",
		url: "",
		pgn: "1. e4 e5 2. Nf3 Nc6 (2... Nf6) *",
		now: new Date(0),
	});
	const chapter = study.chapters[0]!;
	const cards = chapterCards({ chapter, color: "white" });
	const progressById = new Map<string, CardProgress>(
		cards.map((item) => [item.move.id, reviewCard({ result: "recalled", now: new Date(0) })])
	);
	const now = new Date();
	const readScheduled = () =>
		pickNextCard({
			cards: cards.filter((item) => progressById.get(item.move.id)?.interval === 0),
			progressFor: (item) => progressById.get(item.move.id),
			force: false,
			now: new Date(),
		});
	const training = useTraining({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		cards: computed(() => cards),
		reviewMove: ({ move, result }) => {
			progressById.set(
				move.id,
				reviewCard({ progress: progressById.get(move.id), result, now })
			);
		},
		isMoveNew: (move) => !progressById.has(move.id),
		hasUnseenMoves: () => false,
		eligibleMoves: (position) => position.moves,
		nextCard: ({ force }) =>
			pickNextCard({
				cards,
				progressFor: (item) => progressById.get(item.move.id),
				force,
				now: new Date(),
			}),
	});

	return { training, progressById, readScheduled };
}

describe("mistake recovery flow", () => {
	it("returns straight to a failed move on the next step and graduates it on recall", () => {
		const { training, progressById, readScheduled } = setup();
		const missed = training.currentPosition.value!.moves[0]!;
		expect(training.targetMove.value?.id).toBe(missed.id);

		training.playMove({ from: "d2", to: "d4" });
		expect(progressById.get(missed.id)?.interval).toBe(0);
		expect(training.status.value).toBe("wrong");

		training.playMove({ from: missed.from, to: missed.to });
		expect(progressById.get(missed.id)?.interval).toBe(0);

		training.nextCard();
		expect(training.currentPosition.value?.moves).toContain(missed);
		expect(training.targetMove.value?.id).toBe(missed.id);
		expect(training.status.value).toBe("ready");

		training.playMove({ from: missed.from, to: missed.to });
		expect(progressById.get(missed.id)?.interval).toBe(1);
		expect(readScheduled()).toBeUndefined();
	});
});
