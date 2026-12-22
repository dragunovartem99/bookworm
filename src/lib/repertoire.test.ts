import { describe, expect, it } from "vitest";

import {
	chapterCards,
	chapterPositions,
	legalDests,
	parseStudy,
	positionAtPath,
	turnFromFen,
} from "./repertoire";

const pgn = `[Event "Opening study: Italian"]
[ChapterURL "https://lichess.org/study/abcd1234/efgh5678"]
[StudyName "Opening study"]
[ChapterName "Italian"]
[Result "*"]

1. e4 e5 (1... c5 2. Nf3 {Sicilian}) 2. Nf3 Nc6 *`;

describe("parseStudy", () => {
	it("reads study metadata and all variations", () => {
		const study = parseStudy({
			id: "abcd1234",
			url: "https://lichess.org/study/abcd1234",
			pgn,
		});
		const chapter = study.chapters[0];

		expect(study.title).toBe("Opening study");
		expect(chapter?.id).toBe("efgh5678");
		expect(chapter?.title).toBe("Italian");
		expect(chapter?.moves).toHaveLength(1);
		expect(chapter?.moves[0]?.children.map((move) => move.san)).toEqual(["e5", "c5"]);
		expect(chapter?.moves[0]?.children[1]?.children[0]?.comment).toBe("Sicilian");
	});

	it("orders new cards along the main line before its variations", () => {
		const study = parseStudy({ id: "abcd1234", url: "", pgn });
		const cards = chapterCards({ chapter: study.chapters[0]!, color: "white" });

		expect(cards.map((card) => card.move.id)).toEqual(["0", "0.0.0", "0.1.0"]);
		expect(cards.map((card) => card.order)).toEqual([0, 1, 2]);
	});

	it("restores a position from its move IDs", () => {
		const study = parseStudy({ id: "abcd1234", url: "", pgn });
		const chapter = study.chapters[0]!;
		const target = chapterPositions({ chapter, color: "white" }).at(-1)!;
		const path = target.path.map((move) => move.id);

		expect(positionAtPath({ chapter, path })).toEqual(target);
		expect(positionAtPath({ chapter, path: ["missing"] })).toBeUndefined();
	});

	it("keeps positions distinct across branches", () => {
		const study = parseStudy({ id: "abcd1234", url: "", pgn });
		const chapter = study.chapters[0]!;
		const white = chapterPositions({ chapter, color: "white" });
		const black = chapterPositions({ chapter, color: "black" });

		expect(white.map((position) => position.id)).toEqual(["start", "0.0", "0.1"]);
		expect(black.map((position) => position.id)).toEqual(["0", "0.0.0"]);
		expect(white[0]?.moves[0]?.san).toBe("e4");
		expect(black[0]?.moves.map((move) => move.san)).toEqual(["e5", "c5"]);
		expect(white.find((position) => position.id === "0.0")?.branchLevel).toBe(0);
		expect(white.find((position) => position.id === "0.1")?.branchLevel).toBe(1);
	});
});

describe("legalDests", () => {
	it("provides legal board moves", () => {
		expect(
			legalDests("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1").get("e2")
		).toEqual(["e3", "e4"]);
	});
});

describe("turnFromFen", () => {
	it("reads the active color", () => {
		expect(turnFromFen("8/8/8/8/8/8/8/8 b - - 0 1")).toBe("b");
	});
});
