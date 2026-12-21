import type { CardProgress, RepertoireMove, TrainingPosition } from "./types";

type ProgressForMove = (move: RepertoireMove) => CardProgress | undefined;

export function eligibleReplies({
	position,
	isMoveNew,
	progressForMove,
}: {
	position: TrainingPosition;
	isMoveNew: (move: RepertoireMove) => boolean;
	progressForMove: ProgressForMove;
}): RepertoireMove[] {
	const newMoves = position.moves.filter(isMoveNew);
	if (newMoves.length > 0) {
		return position.moves.filter(
			(move) => isMoveNew(move) || progressForMove(move)?.interval === 0
		);
	}

	return position.moves
		.toSorted((a, b) =>
			(progressForMove(a)?.due ?? "").localeCompare(progressForMove(b)?.due ?? "")
		)
		.slice(0, 1);
}

export function recentReply({
	position,
	progressForMove,
}: {
	position: TrainingPosition;
	progressForMove: ProgressForMove;
}): RepertoireMove | undefined {
	return position.moves.toSorted((a, b) =>
		(progressForMove(b)?.lastReviewed ?? "").localeCompare(
			progressForMove(a)?.lastReviewed ?? ""
		)
	)[0];
}
