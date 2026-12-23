import type { RepertoireMove, ReviewResult, TrainingPosition } from "./types";

export type TrainingMoveResult =
	| { kind: "mistake"; target?: RepertoireMove }
	| { kind: "retry"; move: RepertoireMove }
	| { kind: "continue"; move: RepertoireMove; review: Exclude<ReviewResult, "failed"> };

export function resolveTrainingMove({
	position,
	from,
	to,
	hadMistake,
	promotion,
	isMoveNew,
	eligibleMoves,
}: {
	position: TrainingPosition;
	from: string;
	to: string;
	promotion?: string;
	hadMistake: boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
}): TrainingMoveResult {
	const eligible = eligibleMoves(position);
	const candidates = eligible.filter((move) => move.from === from && move.to === to);
	const move = promotion
		? candidates.find((candidate) => candidate.promotion === promotion)
		: (candidates.find((candidate) => !candidate.promotion) ?? candidates[0]);

	if (!move) return { kind: "mistake", target: eligible[0] };
	if (hadMistake) return { kind: "retry", move };

	return {
		kind: "continue",
		move,
		review: isMoveNew(move) ? "guided" : "recalled",
	};
}
