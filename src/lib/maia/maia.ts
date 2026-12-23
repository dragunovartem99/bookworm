import { candidates, pickMove } from "./policy";
import type { PolicyOptions } from "./policy";
import { positionFromFen, toBoardMove } from "./position";
import type { BoardMoveInput } from "./position";
import type { MaiaSession } from "./session";
import { boardTokens } from "./tokens";

export type MaiaMoveRequest = PolicyOptions & {
	session: MaiaSession;
	fen: string;
	elo: number;
	random?: () => number;
};

// One move from Maia as chess.js can play it. `undefined` only when there is no legal move.
export async function maiaMove({
	session,
	fen,
	elo,
	temperature,
	topP,
	random = Math.random,
}: MaiaMoveRequest): Promise<BoardMoveInput | undefined> {
	const position = positionFromFen(fen);
	const legal = candidates(position);
	if (legal.length === 0) return undefined;

	const logits = await session.run({ tokens: boardTokens(position), elo });
	const move = pickMove({ candidates: legal, logits, temperature, topP, random });

	return move ? toBoardMove(position, move) : undefined;
}
