import { arrowShapes, promotionLetter } from "@dragunovartem99/vue-chessground";
import type { BoardMove } from "@dragunovartem99/vue-chessground";
import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";

import type { BoardMoveInput, HintArrow } from "./types";

export function hintShapes(hintArrows: HintArrow[]): DrawShape[] {
	return arrowShapes(
		hintArrows.map(({ move, status }) => ({
			from: move.from,
			to: move.to,
			brush: status,
		}))
	);
}

export function toBoardEvent(move: BoardMove): BoardMoveInput {
	const base = { from: move.from as string, to: move.to as string };

	return move.promotion ? { ...base, promotion: promotionLetter(move.promotion) } : base;
}

export function toSquareMove(move: { from: string; to: string } | null) {
	return move ? { from: move.from as Key, to: move.to as Key } : null;
}
