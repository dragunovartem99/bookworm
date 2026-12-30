import type { RepertoireMove, ReviewResult, StatusMessage, TrainingPosition } from "./types";

export type TrainingMoveResult =
	| { kind: "mistake"; target: RepertoireMove }
	| { kind: "continue"; move: RepertoireMove; review: Exclude<ReviewResult, "failed"> };

export function resolveTrainingMove({
	targetMove,
	from,
	to,
	promotion,
	hadMistake,
	isMoveNew,
}: {
	targetMove: RepertoireMove;
	from: string;
	to: string;
	promotion?: string;
	hadMistake: boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
}): TrainingMoveResult {
	const matches =
		targetMove.from === from &&
		targetMove.to === to &&
		(targetMove.promotion ?? "") === (promotion ?? "");

	if (!matches) return { kind: "mistake", target: targetMove };

	return {
		kind: "continue",
		move: targetMove,
		review: hadMistake || isMoveNew(targetMove) ? "guided" : "recalled",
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
