import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { pickNextCard } from "../lib/queue";
import { chapterCards, parseStudy } from "../lib/repertoire";
import { reviewCard } from "../lib/scheduler";
import type { CardProgress, RepertoireMove, TrainingCard } from "../lib/types";
import { useTraining } from "./useTraining";

afterEach(() => vi.unstubAllGlobals());

const DAY = 24 * 60 * 60_000;
const PGN = "1. e4 e5 (1... c5 2. Nf3 (2. c3) Nc6) 2. Nf3 Nc6 (2... Nf6 3. Bc4) 3. Bb5 *";

function pickCards(cards: TrainingCard[]) {
	const sicilian = cards.find(
		(card) => card.move.san === "Nf3" && card.position.path.some((m) => m.san === "c5")
	)!;
	return {
		sicilian,
		mainline: cards.find((card) => card.move.san === "Bb5")!,
		c3: sicilian.position.moves.find((move) => move.san === "c3")!,
		learning: cards.find(
			(card) => card.move.san === "Nf3" && !card.position.path.some((m) => m.san === "c5")
		)!,
	};
}

function seedProgress(picked: ReturnType<typeof pickCards>, now: Date) {
	const dueProgress = (dueOffsetDays: number): CardProgress => ({
		due: new Date(now.getTime() + dueOffsetDays * DAY).toISOString(),
		interval: 1,
		reviews: 1,
		lapses: 0,
	});
	return new Map<string, CardProgress>([
		[picked.sicilian.move.id, dueProgress(-2)],
		[picked.mainline.move.id, dueProgress(-1)],
		[picked.learning.move.id, reviewCard({ result: "guided", now })],
	]);
}

function setup() {
	const study = parseStudy({ id: "study", url: "", pgn: PGN, now: new Date(0) });
	const chapter = study.chapters[0]!;
	const cards = chapterCards({ chapter, color: "white" });
	const progressById = seedProgress(pickCards(cards), new Date());
	const progressFor = (move: RepertoireMove) => progressById.get(move.id);

	const training = useTraining({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		cards: computed(() => cards),
		reviewMove: ({ move, result }) => {
			progressById.set(
				move.id,
				reviewCard({ progress: progressFor(move), result, now: new Date() })
			);
		},
		isMoveNew: (move) => !progressById.has(move.id),
		nextCard: ({ force }) =>
			pickNextCard({
				cards,
				progressFor: (card) => progressFor(card.move),
				force,
				now: new Date(),
			}),
	});

	return { training, progressFor, ...pickCards(cards) };
}

describe("due review targeting", () => {
	it("serves both due targets directly without detouring into sibling variations or learning cards", () => {
		const { training, progressFor, sicilian, mainline, c3, learning } = setup();

		// Lands straight on the older due review, not in learn mode for sibling c3.
		expect(training.currentPosition.value?.fen).toBe(sicilian.position.fen);
		expect(training.targetMove.value?.id).toBe(sicilian.move.id);
		expect(training.status.value).toBe("ready");
		expect(training.statusMessage.value.key).toBe("training.prompt.replyFromMemory");

		// Playing sibling repertoire move c3 is a mistake on the target card, not on c3.
		training.playMove({ from: c3.from, to: c3.to });
		expect(progressFor(c3)).toBeUndefined();
		expect(progressFor(sicilian.move)?.interval).toBe(0);
		expect(training.status.value).toBe("wrong");

		// Correcting the mistake finishes this card and goes straight to the second due review.
		training.playMove({ from: sicilian.move.from, to: sicilian.move.to });
		expect(progressFor(sicilian.move)?.interval).toBe(0);
		expect(training.targetMove.value?.id).toBe(mainline.move.id);
		expect(training.status.value).toBe("ready");

		// Second due review graduates; now learning cards come back in FIFO order for unaided recall.
		training.playMove({ from: mainline.move.from, to: mainline.move.to });
		expect(progressFor(mainline.move)?.interval).toBe(2);
		expect(training.targetMove.value?.id).toBe(learning.move.id);
		expect(training.status.value).toBe("ready");

		training.playMove({ from: learning.move.from, to: learning.move.to });
		expect(progressFor(learning.move)?.interval).toBe(1);
		expect(training.targetMove.value?.id).toBe(sicilian.move.id);
		expect(training.status.value).toBe("ready");

		training.playMove({ from: sicilian.move.from, to: sicilian.move.to });
		expect(progressFor(sicilian.move)?.interval).toBe(1);
		// Only new cards remain — no lingering learning/due detours.
		expect(training.status.value).toBe("learn");
	});
});
