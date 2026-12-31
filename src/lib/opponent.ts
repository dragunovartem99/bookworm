import { positionAfterMove, turnFromFen } from "./repertoire";
import type { BoardColor, RepertoireMove, TrainingPosition } from "./types";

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

export function pathStepDelay(index: number, total: number): number {
	const remaining = total - index;
	if (remaining === 1) return total === 1 ? 240 : 360;
	if (remaining === 2) return total === 2 ? 110 : 220;

	const trunkCount = Math.max(1, total - 2);
	return Math.max(40, Math.min(65, Math.floor(360 / trunkCount)));
}

export async function walkPath({
	position,
	moves,
	active,
	onPosition,
	delayFor = pathStepDelay,
}: {
	position: TrainingPosition;
	moves: RepertoireMove[];
	active: () => boolean;
	onPosition: (position: TrainingPosition) => void;
	delayFor?: (index: number, total: number) => number;
}): Promise<boolean> {
	let current = position;
	for (let index = 0; index < moves.length; index++) {
		await wait(delayFor(index, moves.length));
		if (!active()) return false;

		current = positionAfterMove({ position: current, move: moves[index]! });
		onPosition(current);
	}

	return active();
}
