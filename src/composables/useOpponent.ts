import type { Ref } from "vue";

import { advanceOpponent } from "../lib/opponent";
import { positionPrompt } from "../lib/position-prompt";
import type { BoardColor, RepertoireMove, TrainingPosition } from "../lib/types";
import type { TrainingSession } from "./useTrainingSession";

export function useOpponent({
	session,
	selectedColor,
	getToken,
	hasUnseenMoves,
	isMoveNew,
	eligibleMoves,
	recentMove,
}: {
	session: TrainingSession;
	selectedColor: Ref<BoardColor>;
	getToken: () => number;
	hasUnseenMoves: (position: TrainingPosition) => boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
	recentMove: (position: TrainingPosition) => RepertoireMove | undefined;
}) {
	async function runOpponent(token: number) {
		const position = session.currentPosition.value;
		if (!position) return;

		session.status.value = "opponent";
		session.statusMessage.value = "Opponent to move…";
		const result = await advanceOpponent({
			position,
			color: selectedColor.value,
			active: () => token === getToken(),
			onPosition: (next) => {
				session.currentPosition.value = next;
				session.displayFen.value = next.fen;
				session.lastMove.value = next.path.at(-1) ?? null;
			},
		});

		if (token !== getToken() || result === "interrupted") return;

		const current = session.currentPosition.value;
		const learn = result === "ready" && current && hasUnseenMoves(current);

		session.status.value = learn ? "learn" : result;
		session.statusMessage.value =
			current && result === "ready"
				? positionPrompt({
						position: current,
						newCount: current.moves.filter((move) => isMoveNew(move)).length,
						repeated: session.visitedFens.has(current.fen),
						lastPlayed: recentMove(current),
						target: eligibleMoves(current)[0],
					})
				: "You’ve reached the end of this line";
		session.hadMistake.value = false;
	}

	return { runOpponent };
}
