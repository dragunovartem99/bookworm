import { positionAfterMove, turnFromFen } from "./repertoire";
import type { BoardColor, RepertoireMove, TrainingPosition } from "./types";

export const STANDARD_ANIMATION_MS = 180;
export const PATH_STEP_MS = STANDARD_ANIMATION_MS / 2;
export const PATH_START_HOLD_MS = 50;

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

export async function walkPath({
	position,
	moves,
	active,
	onPosition,
	onBeforeStep,
	delayFor = (index, total) => (index === total - 1 ? STANDARD_ANIMATION_MS : PATH_STEP_MS),
}: {
	position: TrainingPosition;
	moves: RepertoireMove[];
	active: () => boolean;
	onPosition: (position: TrainingPosition) => void;
	onBeforeStep?: (index: number, total: number) => void;
	delayFor?: (index: number, total: number) => number;
}): Promise<boolean> {
	let current = position;
	for (let index = 0; index < moves.length; index++) {
		if (!active()) return false;

		onBeforeStep?.(index, moves.length);
		current = positionAfterMove({ position: current, move: moves[index]! });
		onPosition(current);
		await wait(delayFor(index, moves.length));
		if (!active()) return false;
	}

	return true;
}

const pathStepDuration = (index: number, total: number) =>
	index >= total - 2 ? STANDARD_ANIMATION_MS : PATH_STEP_MS;

// Context moves at 2x standard speed, then the last two moves with standard animation.
export async function previewPath({
	position,
	moves,
	active,
	onPosition,
	onAnimation,
}: {
	position: TrainingPosition;
	moves: RepertoireMove[];
	active: () => boolean;
	onPosition: (position: TrainingPosition) => void;
	onAnimation: (durationMs: number) => void;
}): Promise<boolean> {
	onAnimation(PATH_STEP_MS);
	onPosition(position);
	await wait(PATH_START_HOLD_MS);
	if (!active()) return false;

	const finished = await walkPath({
		position,
		moves,
		active,
		onPosition,
		delayFor: pathStepDuration,
		onBeforeStep: (index, total) => onAnimation(pathStepDuration(index, total)),
	});
	if (active()) onAnimation(STANDARD_ANIMATION_MS);
	return finished && active();
}
