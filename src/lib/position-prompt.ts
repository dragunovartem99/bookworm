import type { RepertoireMove, StatusMessage, TrainingPosition } from "./types";

export function positionPrompt({
	position,
	newMoves,
}: {
	position: TrainingPosition;
	newMoves: RepertoireMove[];
}): StatusMessage {
	const count = position.moves.length;

	if (count > 1) {
		if (newMoves.length > 0) return { key: "training.prompt.chooseNewReply" };
		return { key: "training.prompt.replyFromMemory" };
	}

	if (count === 1) {
		if (newMoves.length === 1) {
			return { key: "training.prompt.playMove", params: { move: newMoves[0]!.san } };
		}
		return { key: "training.prompt.playFromMemory" };
	}

	return { key: "training.prompt.lineComplete" };
}
