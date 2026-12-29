import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";

import { lichessPgnAnalysisUrl } from "./lichess-analysis";

function simulateLichessPathDecode(url: string): string {
	const raw = url.split("/analysis/pgn/")[1]!.split("?")[0]!;
	return decodeURIComponent(raw).replaceAll("_", " ").replaceAll("+", " ").trim();
}

describe("lichessPgnAnalysisUrl", () => {
	it("omits boilerplate tags and keeps non-boilerplate tags and moves", () => {
		const url = lichessPgnAnalysisUrl({
			pgn: '[Event "?"]\n[ChapterName "Sicilian"]\n[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. Ke2+ *',
		});

		expect(url.startsWith("https://lichess.org/analysis/pgn/")).toBe(true);
		expect(url).not.toContain("%5BEvent");
		expect(url).toContain("%5BChapterName");
		expect(url).not.toContain("?color=");

		const chess = new Chess();
		chess.loadPgn(simulateLichessPathDecode(url));
		expect(chess.history()).toEqual(["Ke2"]);
	});

	it("appends ?color=black only for black orientation", () => {
		expect(lichessPgnAnalysisUrl({ pgn: "1. e4 e5", orientation: "white" })).toBe(
			"https://lichess.org/analysis/pgn/1._e4_e5"
		);
		const blackUrl = lichessPgnAnalysisUrl({ pgn: "1. e4 e5", orientation: "black" });
		expect(blackUrl).toBe("https://lichess.org/analysis/pgn/1._e4_e5?color=black");

		const chess = new Chess();
		chess.loadPgn(simulateLichessPathDecode(blackUrl));
		expect(chess.history()).toEqual(["e4", "e5"]);
	});
});
