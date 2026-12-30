import type { RepertoireMove, ReviewResult, StatusMessage, TrainingPosition } from "./types";

export type TrainingMoveResult =
	| { kind: "mistake"; target?: RepertoireMove }
	| { kind: "continue"; move: RepertoireMove; review: Exclude<ReviewResult, "failed"> };

export function resolveTrainingMove({
	position,
	from,
	to,
	hadMistake,
	promotion,
	targetMove,
	isMoveNew,
	eligibleMoves,
}: {
	position: TrainingPosition;
	from: string;
	to: string;
	promotion?: string;
	hadMistake: boolean;
	targetMove?: RepertoireMove;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
}): TrainingMoveResult {
	const eligible = eligibleMoves(position);
	const candidates = eligible.filter((move) => move.from === from && move.to === to);
	const move = promotion
		? candidates.find((candidate) => candidate.promotion === promotion)
		: (candidates.find((candidate) => !candidate.promotion) ?? candidates[0]);
	const fallback =
		targetMove && position.moves.some((candidate) => candidate.id === targetMove.id)
			? targetMove
			: eligible[0];

	if (!move) return { kind: "mistake", target: fallback };

	return {
		kind: "continue",
		move,
		review: hadMistake || isMoveNew(move) ? "guided" : "recalled",
	};
}

export function trainingPrompt({
	position,
	targetMove,
	isNew,
}: {
	position: TrainingPosition;
	targetMove: RepertoireMove;
	isNew: boolean;
}): StatusMessage {
	if (isNew) return { key: "training.prompt.playMove", params: { move: targetMove.san } };
	if (position.moves.length > 1) return { key: "training.prompt.replyFromMemory" };

	return { key: "training.prompt.playFromMemory" };
}
