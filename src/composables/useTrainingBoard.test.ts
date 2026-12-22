import { describe, expect, it } from "vitest";
import { computed, nextTick, ref } from "vue";

import { parseStudy, positionAtPath } from "../lib/repertoire";
import type { RepertoireMove, TrainingPosition } from "../lib/types";
import { useTrainingBoard } from "./useTrainingBoard";

const study = parseStudy({
	id: "study",
	url: "",
	pgn: "1. e4 e5 (1... c5) 2. Nf3 *",
});
const chapter = study.chapters[0]!;

function boardAt({
	path,
	isMoveNew = () => true,
	needsReview = () => false,
}: {
	path: string[];
	isMoveNew?: (move: RepertoireMove) => boolean;
	needsReview?: (move: RepertoireMove) => boolean;
}) {
	const position = positionAtPath({ chapter, path })!;
	const currentPosition = ref<TrainingPosition | null>(position);
	const status = ref("learn");
	const board = useTrainingBoard({
		currentChapter: computed(() => chapter),
		currentPosition,
		status,
		isMoveNew,
		needsReview,
		eligibleMoves: (candidate) => candidate.moves,
	});

	return { board, currentPosition, status };
}

describe("useTrainingBoard", () => {
	it("shows every new reply at a fork", () => {
		const { board } = boardAt({ path: ["0"] });

		expect(board.boardFen.value).toBe(currentFen(["0"]));
		expect(board.lastMove.value?.san).toBe("e4");
		expect(board.hintArrows.value).toEqual([
			expect.objectContaining({ status: "new" }),
			expect.objectContaining({ status: "new" }),
		]);
	});

	it("automatically hints only the new reply", () => {
		const { board } = boardAt({ path: ["0"], isMoveNew: (move) => move.san === "e5" });

		expect(board.hintArrows.value.map((arrow) => arrow.move.san)).toEqual(["e5"]);
	});

	it("keeps review arrows hidden until branches are requested", () => {
		const { board, status } = boardAt({
			path: ["0"],
			isMoveNew: () => false,
			needsReview: (move) => move.san === "e5",
		});
		status.value = "ready";

		expect(board.hintArrows.value).toEqual([]);

		board.toggleBranches();

		expect(board.hintArrows.value).toEqual([
			expect.objectContaining({ status: "review" }),
			expect.objectContaining({ status: "learned" }),
		]);
	});

	it("marks every reply that needs review", () => {
		const { board } = boardAt({
			path: ["0"],
			isMoveNew: () => false,
			needsReview: () => true,
		});

		board.toggleBranches();

		expect(board.hintArrows.value.map((arrow) => arrow.status)).toEqual(["review", "review"]);
	});

	it("does not automatically hint a due move in a linear review", () => {
		const { board, status } = boardAt({
			path: ["0", "0.0"],
			isMoveNew: () => false,
			needsReview: () => true,
		});
		status.value = "ready";

		expect(board.isFork.value).toBe(false);
		expect(board.hintArrows.value).toEqual([]);
	});

	it("resets branch visibility after advancing the position", async () => {
		const { board, currentPosition } = boardAt({ path: ["0"] });
		board.toggleBranches();
		currentPosition.value = positionAtPath({ chapter, path: ["0", "0.0"] })!;
		await nextTick();

		expect(board.branchesVisible.value).toBe(false);
	});

	it("removes hints as soon as the opponent owns the position", () => {
		const { board, status } = boardAt({ path: ["0"] });

		status.value = "opponent";

		expect(board.hintArrows.value).toEqual([]);
		expect(board.boardFen.value).toBe(currentFen(["0"]));
	});
});

function currentFen(path: string[]): string {
	return positionAtPath({ chapter, path })!.fen;
}
