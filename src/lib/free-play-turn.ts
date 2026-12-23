import type { Chess, Move } from "chess.js";

import type { MaiaClient } from "../composables/useMaiaClient";
import { isPlayersTurn, runMaiaTurn } from "./free-play";
import type { BoardColor } from "./types";

export type OpponentTurnResult =
	| { kind: "played"; move: Move }
	| { kind: "player-turn" }
	| { kind: "no-move" };

export async function takeOpponentTurn({
	client,
	game,
	color,
	elo,
	moveDelayMs,
	ensureReady,
}: {
	client: MaiaClient;
	game: Chess;
	color: BoardColor;
	elo: number;
	moveDelayMs: number;
	ensureReady: () => Promise<boolean>;
}): Promise<OpponentTurnResult> {
	if (game.isGameOver()) return { kind: "no-move" };
	if (isPlayersTurn(game.fen(), color)) return { kind: "player-turn" };
	if (!(await ensureReady())) return { kind: "no-move" };

	const played = await runMaiaTurn({ client, game, elo, moveDelayMs });
	return played ? { kind: "played", move: played } : { kind: "no-move" };
}
