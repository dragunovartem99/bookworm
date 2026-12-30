import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { pickNextCard } from "../lib/queue";
import { chapterCards, parseStudy } from "../lib/repertoire";
import { reviewCard } from "../lib/scheduler";
import type { CardProgress, RepertoireMove, TrainingCard } from "../lib/types";
import { useTraining } from "./useTraining";

beforeEach(() => {
	vi.useFakeTimers();
	const s = new Map<string, string>();
	vi.stubGlobal("window", { setTimeout, clearTimeout });
	vi.stubGlobal("sessionStorage", {
		getItem: (k: string) => s.get(k) ?? null,
		setItem: (k: string, v: string) => void s.set(k, v),
	});
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const DAY = 24 * 60 * 60_000;
const PGN = "1. e4 e5 (1... c5 2. Nf3 (2. c3) d6) 2. Nf3 Nc6 3. Bb5 *";
function setup() {
	const study = parseStudy({ id: "study", url: "", pgn: PGN, now: new Date(0) });
	const chapter = study.chapters[0]!;
	const cards = chapterCards({ chapter, color: "white" });
	const now = new Date();
	const due = (daysAgo: number) =>
		reviewCard({ result: "recalled", now: new Date(now.getTime() - daysAgo * DAY) });
	const nf3 = (inSicilian: boolean) =>
		cards.find(
			(c) =>
				c.move.san === "Nf3" && c.position.path.some((m) => m.san === "c5") === inSicilian
		)!;
	const sicilian = nf3(true);
	const learning = nf3(false);
	const mainline = cards.find((card) => card.move.san === "Bb5")!;

	const progressById = new Map<string, CardProgress>([
		[sicilian.move.id, due(4)],
		[mainline.move.id, due(3)],
		[learning.move.id, reviewCard({ result: "guided", now })],
	]);
	const progressFor = (move: RepertoireMove) => progressById.get(move.id);
	const nextCard = vi.fn<({ force }: { force: boolean }) => TrainingCard | undefined>(
		({ force }) =>
			pickNextCard({ cards, progressFor: (c) => progressFor(c.move), force, now: new Date() })
	);
	const training = useTraining({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		cards: computed(() => cards),
		reviewMove: ({ move, result }) => {
			const next = reviewCard({ progress: progressFor(move), result, now: new Date() });
			progressById.set(move.id, next);
		},
		isMoveNew: (move) => !progressById.has(move.id),
		hasUnseenMoves: (position) => position.moves.some((move) => !progressById.has(move.id)),
		nextCard,
	});
	return { training, progressFor, sicilian, mainline };
}

describe("due review targeting with full line play", () => {
	it("opens the due line first, plays the variation out, then serves the next due review", async () => {
		const { training, progressFor, sicilian, mainline } = setup();
		await vi.advanceTimersByTimeAsync(500);
		expect(training.currentPosition.value?.fen).toBe(sicilian.position.fen);
		expect(training.targetMove.value?.id).toBe(sicilian.move.id);
		expect(training.status.value).toBe("ready");

		training.playMove({ from: sicilian.move.from, to: sicilian.move.to });
		await vi.advanceTimersByTimeAsync(500);
		expect(training.status.value).toBe("complete");
		expect(training.currentPosition.value?.path.map((m) => m.san)).toEqual([
			"e4",
			"c5",
			"Nf3",
			"d6",
		]);
		expect(progressFor(sicilian.move)?.interval).toBe(2);

		training.nextCard();
		await vi.advanceTimersByTimeAsync(1000);
		expect(training.targetMove.value?.id).toBe(mainline.move.id);
		expect(training.status.value).toBe("ready");
	});
	it("sends a failed review into learning without letting it block the other due review", async () => {
		const { training, progressFor, sicilian, mainline } = setup();
		await vi.advanceTimersByTimeAsync(500);
		training.playMove({ from: "a2", to: "a3" });
		expect(progressFor(sicilian.move)?.interval).toBe(0);
		expect(training.status.value).toBe("wrong");
		training.playMove({ from: sicilian.move.from, to: sicilian.move.to });
		expect(progressFor(sicilian.move)?.interval).toBe(0);
		await vi.advanceTimersByTimeAsync(500);
		expect(training.status.value).toBe("complete");

		training.nextCard();
		await vi.advanceTimersByTimeAsync(1000);
		expect(training.targetMove.value?.id).toBe(mainline.move.id);
	});
});
