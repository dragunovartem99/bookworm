import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, nextTick, ref } from "vue";

import type { BoardMoveInput } from "../lib/maia/position";
import { parseStudy, positionAtPath } from "../lib/repertoire";
import type { TrainingCard } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTraining } from "./useTraining";
import { useTrainingPremove } from "./useTrainingPremove";

afterEach(() => (vi.useRealTimers(), vi.unstubAllGlobals()));

function setup() {
	const session = createTrainingSessionState();
	const playMove = vi.fn<(move: BoardMoveInput) => void>();
	const token = ref(1);
	const premoves = useTrainingPremove({
		session,
		isMoveNew: () => false,
		eligibleMoves: (position) => position.moves,
		playMove,
		getToken: () => token.value,
	});

	const study = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 (1... c5) 2. Nf3 Nc6 *" });
	const chapter = study.chapters[0]!;
	const afterE4 = positionAtPath({ chapter, path: ["0"] })!;
	const afterE4E5 = positionAtPath({ chapter, path: ["0", "0.0"] })!;
	session.currentPosition.value = afterE4;
	session.status.value = "opponent";

	return { session, playMove, token, premoves, afterE4E5 };
}

describe("useTrainingPremove", () => {
	it("plays an applicable premove after the opponent's reply and clears it", async () => {
		const { session, playMove, premoves, afterE4E5 } = setup();
		await nextTick();

		premoves.setPremove({ from: "g1", to: "f3" });
		expect(premoves.premove.value).toEqual({ from: "g1", to: "f3" });

		session.currentPosition.value = afterE4E5;
		session.status.value = "ready";
		await nextTick();

		expect(playMove).toHaveBeenCalledTimes(1);
		expect(playMove).toHaveBeenCalledWith({ from: "g1", to: "f3" });
		expect(premoves.premove.value).toBeNull();
	});

	it("silently drops premoves outside the repertoire and stale premoves after a card switch", async () => {
		const { session, playMove, token, premoves, afterE4E5 } = setup();
		await nextTick();

		premoves.setPremove({ from: "f1", to: "b5" });
		session.currentPosition.value = afterE4E5;
		session.status.value = "ready";
		await nextTick();
		expect(playMove).not.toHaveBeenCalled();

		session.status.value = "opponent";
		await nextTick();
		premoves.setPremove({ from: "g1", to: "f3" });
		token.value += 1;
		session.status.value = "ready";
		await nextTick();
		expect(playMove).not.toHaveBeenCalled();

		session.status.value = "ready";
		premoves.setPremove({ from: "g1", to: "f3" });
		expect(premoves.premove.value).toBeNull();
	});
});

describe("training premoves through useTraining", () => {
	it("applies a premove queued during the opponent's 380ms reply window", async () => {
		vi.useFakeTimers();
		vi.stubGlobal("window", { setTimeout });
		vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {} });
		const study = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 2. Nf3 *" });
		const chapter = study.chapters[0]!;
		const startPosition = positionAtPath({ chapter, path: [] })!;
		const card: TrainingCard = {
			position: startPosition,
			move: startPosition.moves[0]!,
			order: 0,
		};

		const training = useTraining({
			study: computed(() => study),
			currentChapter: computed(() => chapter),
			selectedColor: ref("white"),
			cards: computed(() => [card]),
			reviewMove: () => {},
			isMoveNew: () => false,
			hasUnseenMoves: () => false,
			eligibleMoves: (position) => position.moves,
			nextCard: () => card,
		});

		training.playMove({ from: "e2", to: "e4" });
		expect(training.canPremove.value).toBe(true);
		training.setPremove({ from: "g1", to: "f3" });

		await vi.advanceTimersByTimeAsync(400);
		await nextTick();

		expect(training.currentPosition.value?.path.map((move) => move.san)).toEqual([
			"e4",
			"e5",
			"Nf3",
		]);
	});
});
