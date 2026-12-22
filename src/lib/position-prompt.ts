import type { RepertoireMove, TrainingPosition } from "./types";

export function positionPrompt({
	position,
	newMoves,
}: {
	position: TrainingPosition;
	newMoves: RepertoireMove[];
}): string {
	const count = position.moves.length;

	if (count > 1) {
		if (newMoves.length > 0) return "Choose a new reply";
		return "Play a reply from memory";
	}

	if (count === 1) {
		if (newMoves.length === 1) return `Play ${newMoves[0]!.san}`;
		return "Play from memory";
	}

	return "Line complete";
}
