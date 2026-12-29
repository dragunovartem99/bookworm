import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";

import { fullBranchPgn } from "./branch-pgn";
import { lichessPgnAnalysisUrl } from "./lichess-analysis";
import { parseStudy } from "./repertoire";

function makeChapter() {
	const study = parseStudy({
		id: "study001",
		url: "",
		pgn: "1. e4 e5 2. Nf3 Nc6 (2... Nf6 3. Bc4) 3. Bb5 a6 *",
		now: new Date(0),
	});
	return study.chapters[0]!;
}

// Mirrors lila's UserAnalysis.pgn: URL-decode path, then replace "_" and "+" with spaces.
function simulateLichessDecode(url: string): string {
	const raw = url.split("/analysis/pgn/")[1]!;
	return decodeURIComponent(raw).replaceAll("_", " ").replaceAll("+", " ").trim();
}

describe("fullBranchPgn", () => {
	it("combines the branch from chapter start with Maia continuation moves", () => {
		const chapter = makeChapter();
		const branchMoves = ["e4", "e5", "Nf3", "Nc6"];
		const board = new Chess(chapter.fen);
		for (const san of branchMoves) board.move(san);

		const pgn = fullBranchPgn({
			chapterFen: chapter.fen,
			chapterMoves: chapter.moves,
			startFen: board.fen(),
			playMoves: ["Bb5", "a6"],
		});

		expect(pgn).toContain("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6");
		expect(pgn).not.toContain("[FEN");

		const check = new Chess();
		check.loadPgn(pgn);
		expect(check.history()).toEqual(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"]);
	});

	it("falls back to a FEN-based PGN when startFen is outside the chapter tree", () => {
		const chapter = makeChapter();
		const pgn = fullBranchPgn({
			chapterFen: chapter.fen,
			chapterMoves: chapter.moves,
			startFen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1",
			playMoves: ["Ke2", "Kd7"],
		});

		expect(pgn).toContain("4k3/8/8/8/8/8/8/4K3");
		expect(pgn).toContain("Ke2");

		const decoded = simulateLichessDecode(lichessPgnAnalysisUrl({ pgn }));
		const reloaded = new Chess();
		reloaded.loadPgn(decoded);
		expect(reloaded.history()).toEqual(["Ke2", "Kd7"]);
		const expected = new Chess();
		expected.loadPgn(pgn);
		expect(reloaded.fen()).toBe(expected.fen());
	});

	it("survives Lichess PGN URL decoding with checks and castling intact", () => {
		const chapter = makeChapter();
		const board = new Chess(chapter.fen);
		for (const san of ["e4", "e5", "Nf3", "Nc6"]) board.move(san);

		const playMoves = ["Bb5", "Nf6", "O-O", "Be7", "d4", "O-O", "Nc3", "d6", "Nd5", "Nxd5"];
		const pgn = fullBranchPgn({
			chapterFen: chapter.fen,
			chapterMoves: chapter.moves,
			startFen: board.fen(),
			playMoves,
		});
		const expected = new Chess();
		expected.loadPgn(pgn);

		const url = lichessPgnAnalysisUrl({ pgn });
		expect(url.startsWith("https://lichess.org/analysis/pgn/1._e4_e5_")).toBe(true);
		expect(url).not.toContain("%5B");

		const decoded = simulateLichessDecode(url);
		const reloaded = new Chess();
		reloaded.loadPgn(decoded);

		expect(reloaded.history()).toEqual(expected.history());
		expect(reloaded.fen()).toBe(expected.fen());
	});
});
