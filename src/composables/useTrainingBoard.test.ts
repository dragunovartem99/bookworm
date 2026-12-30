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
	targetId,
	statusValue = "ready",
	isMoveNew = () => false,
	needsReview = () => false,
}: {
	path: string[];
	targetId?: string;
	statusValue?: string;
	isMoveNew?: (move: RepertoireMove) => boolean;
	needsReview?: (move: RepertoireMove) => boolean;
}) {
	const position = positionAtPath({ chapter, path })!;
	const currentPosition = ref<TrainingPosition | null>(position);
	const status = ref(statusValue);
	const targetMove = computed(() => position.moves.find((move) => move.id === targetId));
	const board = useTrainingBoard({
		currentChapter: computed(() => chapter),
		currentPosition,
		status,
		isMoveNew,
		needsReview,
		targetMove,
	});

	return { board, currentPosition, status, targetMove };
}

describe("useTrainingBoard", () => {
	it("hints only the selected new target move at a fork, not every new reply", () => {
		const target = positionAtPath({ chapter, path: ["0"] })!.moves[1]!;
		const { board } = boardAt({
			path: ["0"],
			targetId: target.id,
			statusValue: "learn",
			isMoveNew: () => true,
		});

		expect(board.hintArrows.value.map((arrow) => arrow.move.id)).toEqual([target.id]);
	});

	it("keeps review hints hidden until branches are requested, then colors all branches", () => {
		const { board } = boardAt({
			path: ["0"],
			needsReview: (move) => move.san === "e5",
		});

		expect(board.hintArrows.value).toEqual([]);
		board.toggleBranches();
		expect(board.hintArrows.value.map((arrow) => arrow.status)).toEqual(["review", "learned"]);
	});

	it("hints the failed target move on a fork after a mistake", () => {
		const target = positionAtPath({ chapter, path: ["0"] })!.moves[1]!;
		const { board } = boardAt({ path: ["0"], targetId: target.id, statusValue: "wrong" });

		expect(board.hintArrows.value.map((arrow) => arrow.move.id)).toEqual([target.id]);
	});

	it("resets branch visibility after switching positions", async () => {
		const { board, currentPosition } = boardAt({ path: ["0"] });
		board.toggleBranches();
		currentPosition.value = positionAtPath({ chapter, path: ["0", "0.0"] })!;
		await nextTick();
		expect(board.branchesVisible.value).toBe(false);
	});

	it("removes hints when summary is shown", () => {
		const { board, status } = boardAt({ path: ["0"], statusValue: "ready" });
		status.value = "caughtUp";
		expect(board.hintArrows.value).toEqual([]);
		expect(board.canMove.value).toBe(false);
	});
});
