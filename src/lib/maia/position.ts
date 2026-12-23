import { Chess, castlingSide } from "chessops/chess";
import { parseFen } from "chessops/fen";
import type { NormalMove, Role } from "chessops/types";
import { kingCastlesTo, makeSquare } from "chessops/util";

export type PromotionLetter = "q" | "r" | "b" | "n";

export type BoardMoveInput = {
	from: string;
	to: string;
	promotion?: PromotionLetter;
};

const ROLE_LETTERS: Partial<Record<Role, PromotionLetter>> = {
	queen: "q",
	rook: "r",
	bishop: "b",
	knight: "n",
};

export function positionFromFen(fen: string): Chess {
	const setup = parseFen(fen);
	if (setup.isErr) throw new Error(`Invalid FEN for Maia: ${fen}`);

	const position = Chess.fromSetup(setup.value);
	if (position.isErr) throw new Error(`Illegal position for Maia: ${fen}`);

	return position.value;
}

// chessops names castling by the rook's square (`e1h1`); chess.js and standard UCI name it by
// where the king lands (`e1g1`).
export function toBoardMove(position: Chess, move: NormalMove): BoardMoveInput {
	const side = castlingSide(position, move);
	const to = side === undefined ? move.to : kingCastlesTo(position.turn, side);

	const promotion = move.promotion ? ROLE_LETTERS[move.promotion] : undefined;

	return {
		from: makeSquare(move.from),
		to: makeSquare(to),
		...(promotion ? { promotion } : {}),
	};
}
