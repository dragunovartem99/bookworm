import { positionAfterMove, turnFromFen } from "./repertoire";
import type { BoardColor, TrainingPosition } from "./types";

const wait = (duration: number) =>
	new Promise((resolve) => {
		window.setTimeout(resolve, duration);
	});

export async function advanceOpponent({
	position,
	color,
	active,
	onPosition,
}: {
	position: TrainingPosition;
	color: BoardColor;
	active: () => boolean;
	onPosition: (position: TrainingPosition) => void;
}): Promise<"ready" | "complete" | "interrupted"> {
	if (!active()) return "interrupted";
	if (position.moves.length === 0) return "complete";

	const turn = color === "white" ? "w" : "b";
	if (turnFromFen(position.fen) === turn) return "ready";

	await wait(380);
	if (!active()) return "interrupted";

	const move = position.moves[0];
	if (!move) return "complete";

	const next = positionAfterMove({ position, move });
	onPosition(next);

	return advanceOpponent({ position: next, color, active, onPosition });
}
