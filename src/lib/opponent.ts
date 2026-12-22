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
	const turn = color === "white" ? "w" : "b";
	let current = position;

	while (active()) {
		if (current.moves.length === 0) return "complete";
		if (turnFromFen(current.fen) === turn) return "ready";

		await wait(380);
		if (!active()) return "interrupted";

		const move = current.moves[0];
		if (!move) return "complete";

		current = positionAfterMove({ position: current, move });
		onPosition(current);
	}

	return "interrupted";
}
