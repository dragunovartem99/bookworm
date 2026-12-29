import { Chess } from "chess.js";
import type { Square } from "chess.js";

import type { MaiaClient } from "../composables/useMaiaClient";
import type { BoardMoveInput } from "./maia/position";
import { maiaSettingsFor } from "./maia/settings";
import type { BoardColor } from "./types";

export type PlayOutcome = {
	key: string;
};

export function tryPlayerMove({ game, move }: { game: Chess; move: BoardMoveInput }) {
	try {
		return game.move(move);
	} catch {
		return undefined;
	}
}

// Fetches Maia's reply with a minimum beat so the opponent's move is visually legible, then
// plays it onto the game. Throws if the model or a malformed reply fails.
export async function runMaiaTurn({
	client,
	game,
	elo,
	moveDelayMs,
}: {
	client: MaiaClient;
	game: Chess;
	elo: number;
	moveDelayMs: number;
}) {
	const [reply] = await Promise.all([
		client.move({ fen: game.fen(), settings: maiaSettingsFor(elo) }),
		new Promise((resolve) => {
			setTimeout(resolve, moveDelayMs);
		}),
	]);

	return reply ? tryPlayerMove({ game, move: reply }) : undefined;
}

export function isPlayersTurn(fen: string, color: BoardColor): boolean {
	const turn = fen.split(" ")[1] === "b" ? "black" : "white";
	return turn === color;
}

export function isPromotionTarget({
	fen,
	from,
	to,
}: {
	fen: string;
	from: string;
	to: string;
}): boolean {
	const chess = new Chess(fen);

	return chess
		.moves({ square: from as Square, verbose: true })
		.some((move) => move.to === to && Boolean(move.promotion));
}

export function outcomeMessage(game: Chess, playerColor: BoardColor): PlayOutcome {
	if (game.isCheckmate()) {
		const mated = game.turn() === "w" ? "white" : "black";
		return { key: mated === playerColor ? "freePlay.lost" : "freePlay.won" };
	}
	if (game.isStalemate()) return { key: "freePlay.stalemate" };
	if (game.isThreefoldRepetition()) return { key: "freePlay.repetition" };
	if (game.isInsufficientMaterial()) return { key: "freePlay.insufficient" };
	if (game.isDraw()) return { key: "freePlay.draw" };

	return { key: "freePlay.over" };
}

export function freePlayPgn({ startFen, moves }: { startFen: string; moves: string[] }): string {
	const game = new Chess(startFen);
	for (const san of moves) game.move(san);
	return game.pgn();
}
