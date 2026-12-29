import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, effectScope, nextTick, ref } from "vue";

import type { BoardMoveInput } from "../lib/maia/position";
import { useContinuation } from "./useContinuation";
import { useFreePlay } from "./useFreePlay";

vi.mock("./useFreePlay", () => ({ useFreePlay: vi.fn<typeof useFreePlay>() }));

afterEach(() => {
	vi.clearAllMocks();
});

describe("continuation board routing", () => {
	it("switches board and move handlers and stops on context changes", async () => {
		const active = ref(false);
		const startFen = ref("");
		const freePlay = {
			active: computed(() => active.value),
			startFen: computed(() => startFen.value),
			fen: computed(() => "free-fen"),
			lastMove: computed(() => null),
			moves: computed(() => []),
			statusMessage: computed(() => ({ key: "freePlay.setupPrompt" })),
			elo: ref(1500),
			canMove: computed(() => true),
			canPremove: computed(() => true),
			premove: ref<BoardMoveInput | null>(null),
			dests: computed(() => new Map()),
			resetKey: ref(2),
			isSetup: computed(() => false),
			start: vi.fn<(fen: string) => void>((fen) => {
				startFen.value = fen;
				active.value = true;
			}),
			begin: vi.fn<() => void>(),
			playMove: vi.fn<(move: BoardMoveInput) => void>(),
			restart: vi.fn<() => void>(),
			stop: vi.fn<() => void>(() => {
				active.value = false;
			}),
			resume: vi.fn<() => void>(() => {
				active.value = true;
			}),
			setPremove: vi.fn<(move: BoardMoveInput) => void>(),
			clearPremove: vi.fn<() => void>(),
		};
		vi.mocked(useFreePlay).mockReturnValue(
			freePlay as unknown as ReturnType<typeof useFreePlay>
		);
		const trainingBoard = {
			boardFen: computed(() => "training-fen"),
			boardDests: computed(() => new Map()),
			canMove: computed(() => true),
			canPremove: computed(() => true),
			premove: ref<BoardMoveInput | null>(null),
			setPremove: vi.fn<(move: BoardMoveInput) => void>(),
			clearPremove: vi.fn<() => void>(),
			lastMove: computed(() => null),
			hintArrows: computed(() => []),
		};
		const onTrainingMove = vi.fn<(move: BoardMoveInput) => void>();
		const chapterId = ref("chapter");
		const scope = effectScope();
		const continuation = scope.run(() =>
			useContinuation({
				studyId: ref("study"),
				chapterId,
				selectedColor: ref("white"),
				position: ref({
					id: "p",
					fen: "position-fen",
					moves: [],
					path: [],
					branchLevel: 0,
				}),
				trainingBoard,
				resetKey: ref(5),
				onTrainingMove,
			})
		)!;
		const move = { from: "e2", to: "e4" };

		expect(continuation.board.value.fen).toBe("training-fen");
		continuation.onBoardMove(move);
		expect(onTrainingMove).toHaveBeenCalledWith(move);
		continuation.startFreePlay();
		expect(freePlay.start).toHaveBeenCalledWith("position-fen");
		expect(continuation.board.value).toMatchObject({ fen: "free-fen", resetKey: 7 });
		continuation.onBoardMove(move);
		continuation.onBoardPremove(move);
		continuation.onBoardPremoveCancel();
		expect(freePlay.playMove).toHaveBeenCalledWith(move);
		expect(freePlay.setPremove).toHaveBeenCalledWith(move);
		expect(freePlay.clearPremove).toHaveBeenCalledOnce();

		freePlay.stop();
		continuation.startFreePlay();
		expect(freePlay.resume).toHaveBeenCalledOnce();
		chapterId.value = "next";
		await nextTick();
		expect(freePlay.stop).toHaveBeenCalledTimes(2);
		scope.stop();
	});
});
