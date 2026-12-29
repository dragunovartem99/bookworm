import { describe, expect, it } from "vitest";

import { chapterPositions, parseStudy } from "./repertoire";
import { buildSanTrace, buildTrace } from "./trace";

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

describe("buildSanTrace", () => {
	it("numbers Maia moves from the start FEN side to move", () => {
		const trace = buildSanTrace({
			startFen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
			moves: ["Nf3", "Nc6", "Bb5"],
		});
		expect(trace.map((item) => item.label)).toEqual(["2.", "", "3."]);
		expect(trace.at(-1)).toMatchObject({ san: "Bb5", white: true, current: true });
	});
});
