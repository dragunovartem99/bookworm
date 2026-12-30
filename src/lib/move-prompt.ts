import type { RepertoireMove, StatusMessage, TrainingPosition } from "./types";

// Single prompt builder for both a selected card (targetMove set) and line continuation.
export function movePrompt({
	position,
	targetMove,
	newMoves,
}: {
	position: TrainingPosition;
	targetMove?: RepertoireMove;
	newMoves: RepertoireMove[];
}): StatusMessage {
	if (targetMove) {
		const targetNew = newMoves.some((move) => move.id === targetMove.id);
		if (targetNew) return { key: "training.prompt.playMove", params: { move: targetMove.san } };
		return {
			key:
				position.moves.length > 1
					? "training.prompt.replyFromMemory"
					: "training.prompt.playFromMemory",
		};
	}

	const count = position.moves.length;
	if (count > 1) {
		return {
			key:
				newMoves.length > 0
					? "training.prompt.chooseNewReply"
					: "training.prompt.replyFromMemory",
		};
	}
	if (count === 1) {
		if (newMoves.length === 1) {
			return { key: "training.prompt.playMove", params: { move: newMoves[0]!.san } };
		}
		return { key: "training.prompt.playFromMemory" };
	}

	return { key: "training.prompt.lineComplete" };
}
