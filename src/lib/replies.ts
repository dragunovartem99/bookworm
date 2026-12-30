import { isDue } from "./scheduler";
import type { CardProgress, RepertoireMove } from "./types";

export function needsReplyReview({
	move,
	progressForMove,
}: {
	move: RepertoireMove;
	progressForMove: (move: RepertoireMove) => CardProgress | undefined;
}): boolean {
	const progress = progressForMove(move);
	return progress?.interval === 0 || isDue({ progress });
}
