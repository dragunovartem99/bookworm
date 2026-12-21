import { describe, expect, it } from "vitest";

import { chapterPositions, parseStudy } from "./repertoire";
import { buildTrace } from "./trace";

const pgn = `[StudyName "Study"]
[ChapterName "One"]

1. e4 e5 (1... c5) *`;

describe("buildTrace", () => {
	const study = parseStudy({ id: "abcd1234", url: "", pgn });
	const chapter = study.chapters[0]!;
	const position = chapterPositions({ chapter, color: "black" })[0];

	it("numbers only moves actually played in the line", () => {
		const trace = buildTrace({ chapterFen: chapter.fen, position });

		expect(trace.map((move) => `${move.label} ${move.san}`.trim())).toEqual(["1. e4"]);
		expect(trace).toHaveLength(1);
		expect(trace[0]?.current).toBe(true);
	});
});
