import { isDue } from "./scheduler";
import type { CardProgress, RepertoireMove, TrainingPosition } from "./types";

type ProgressForMove = (move: RepertoireMove) => CardProgress | undefined;

export function needsReplyReview({
	move,
	progressForMove,
}: {
	move: RepertoireMove;
	progressForMove: ProgressForMove;
}): boolean {
	const progress = progressForMove(move);
	return progress?.interval === 0 || isDue({ progress });
}

export function eligibleReplies({
	position,
	isMoveNew,
	progressForMove,
}: {
	position: TrainingPosition;
	isMoveNew: (move: RepertoireMove) => boolean;
	progressForMove: ProgressForMove;
}): RepertoireMove[] {
	function priority(move: RepertoireMove): number {
		if (isMoveNew(move)) return 0;
		return needsReplyReview({ move, progressForMove }) ? 1 : 2;
	}

	return position.moves.toSorted(
		(a, b) =>
			priority(a) - priority(b) ||
			(progressForMove(a)?.due ?? "").localeCompare(progressForMove(b)?.due ?? "")
	);
}
