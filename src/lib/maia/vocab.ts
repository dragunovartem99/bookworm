import type { NormalMove, Role } from "chessops/types";

// Maia's output space: every from-to pair of squares, then promotions from rank 7 to rank 8.
export const MOVE_COUNT = 4352;

// Upstream order from `get_all_possible_moves()` (['q', 'r', 'b', 'n']). Not chessops's order.
const PROMOTIONS: Role[] = ["queen", "rook", "bishop", "knight"];

export function moveIndex({ from, to, promotion }: NormalMove): number {
	if (promotion === undefined) return from * 64 + to;

	return 4096 + ((from & 7) * 8 + (to & 7)) * 4 + PROMOTIONS.indexOf(promotion);
}
