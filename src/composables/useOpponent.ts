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
}: {
	session: TrainingSession;
	selectedColor: Ref<BoardColor>;
	getToken: () => number;
	hasUnseenMoves: (position: TrainingPosition) => boolean;
	isMoveNew: (move: RepertoireMove) => boolean;
}) {
	async function runOpponent(token: number) {
		const position = session.currentPosition.value;
		if (!position) return;

		session.status.value = "opponent";
		session.statusMessage.value = { key: "training.prompt.opponentTurn" };
		const result = await advanceOpponent({
			position,
			color: selectedColor.value,
			active: () => token === getToken(),
			onPosition: (next) => {
				session.currentPosition.value = next;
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
						newMoves: current.moves.filter((move) => isMoveNew(move)),
					})
				: { key: "training.prompt.endOfLine" };
		if (session.status.value === "learn" || session.status.value === "ready") {
			session.cardIsReview.value = !learn;
		}
		session.hadMistake.value = false;
	}

	return { runOpponent };
}
