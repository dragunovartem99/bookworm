import { describe, expect, it } from "vitest";
import { computed, ref } from "vue";

import { parseStudy, positionAtPath } from "../lib/repertoire";
import { useTrainingBoard } from "./useTrainingBoard";

describe("mistake hint target", () => {
	it("hints the failed target move on a fork after a mistake", () => {
		const chapter = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 (1... c5) *" }).chapters[0]!;
		const position = positionAtPath({ chapter, path: ["0"] })!;
		const target = position.moves[1]!;
		const board = useTrainingBoard({
			currentChapter: computed(() => chapter),
			currentPosition: ref(position),
			status: ref("wrong"),
			isMoveNew: () => true,
			needsReview: () => true,
			eligibleMoves: (candidate) => candidate.moves,
			targetMove: computed(() => target),
		});

		expect(board.hintArrows.value.map((arrow) => arrow.move.id)).toEqual([target.id]);
	});
});
