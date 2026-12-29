import { Chess } from "chess.js";

import { freePlayPgn } from "./free-play";
import type { RepertoireMove } from "./types";

function fenKey(fen: string): string {
	return fen.split(" ").slice(0, 4).join(" ");
}

export function findBranchSanPath({
	moves,
	targetFen,
}: {
	moves: RepertoireMove[];
	targetFen: string;
}): string[] | null {
	const target = fenKey(targetFen);

	for (const move of moves) {
		if (fenKey(move.fen) === target) return [move.san];
		const childPath = findBranchSanPath({ moves: move.children, targetFen });
		if (childPath) return [move.san, ...childPath];
	}

	return null;
}

export function fullBranchPgn({
	chapterFen,
	chapterMoves,
	startFen,
	playMoves,
}: {
	chapterFen: string;
	chapterMoves: RepertoireMove[];
	startFen: string;
	playMoves: string[];
}): string {
	const prefix =
		chapterFen && fenKey(chapterFen) === fenKey(startFen)
			? []
			: findBranchSanPath({ moves: chapterMoves, targetFen: startFen });

	if (!chapterFen || prefix === null) {
		return freePlayPgn({ startFen, moves: playMoves });
	}

	const game = new Chess(chapterFen);
	for (const san of [...prefix, ...playMoves]) game.move(san);

	return game.pgn();
}
