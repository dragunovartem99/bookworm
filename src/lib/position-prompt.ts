import type { RepertoireMove, TrainingPosition } from "./types";

export function positionPrompt({
	position,
	newCount,
	repeated,
	lastPlayed,
	target,
}: {
	position: TrainingPosition;
	newCount: number;
	repeated: boolean;
	lastPlayed?: RepertoireMove;
	target?: RepertoireMove;
}): string {
	const count = position.moves.length;

	if (newCount > 1) {
		return repeated ? "Same position. Try a new reply" : "Follow an arrow to play a new reply";
	}

	if (newCount === 1) {
		const san = target?.san ?? position.moves[0]?.san;
		return repeated ? `Same position. Play ${san}` : `Play ${san}`;
	}

	if (count > 1) {
		if (repeated && count === 2 && lastPlayed) return "Play the other reply from memory";
		if (repeated) return "Play a different reply from memory";
		return "Play a reply from memory";
	}

	if (count === 1) {
		if (repeated) return "Play the same move from memory";
		return "Play your move from memory";
	}

	return "Line complete";
}

export function replyProgress({
	position,
	newCount,
	lastPlayed,
}: {
	position: TrainingPosition;
	newCount: number;
	lastPlayed?: RepertoireMove;
}) {
	const count = position.moves.length;
	if (count < 2) return "";
	if (newCount > 0) return `${newCount} of ${count} replies left to learn`;
	if (lastPlayed) return `Not ${lastPlayed.san} this time`;
	return `${count} replies in your repertoire`;
}
