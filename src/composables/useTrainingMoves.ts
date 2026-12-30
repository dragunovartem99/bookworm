import type { ComputedRef } from "vue";

import { resolveTrainingMove } from "../lib/training-move";
import type { RepertoireMove, ReviewResult } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type MoveTools = {
	session: TrainingSessionState;
	targetMove: ComputedRef<RepertoireMove | undefined>;
	reviewMove: (review: { move: RepertoireMove; result: ReviewResult }) => void;
	isMoveNew: (move: RepertoireMove) => boolean;
	chooseNextCard: () => void;
};

function playableTarget(session: TrainingSessionState, target?: RepertoireMove) {
	const playable = ["learn", "ready", "wrong"].includes(session.status.value);
	return session.currentPosition.value && playable ? target : undefined;
}

function registerMistake({ session, target, reviewMove }: MoveTools & { target: RepertoireMove }) {
	if (session.hadMistake.value) return;

	session.hadMistake.value = true;
	reviewMove({ move: target, result: "failed" });
	session.sessionReviews.value += 1;
}

function playTrainingMove({
	from,
	to,
	promotion,
	...tools
}: { from: string; to: string; promotion?: string } & MoveTools) {
	const { session } = tools;
	const target = playableTarget(session, tools.targetMove.value);
	if (!target) return;

	const result = resolveTrainingMove({
		targetMove: target,
		from,
		to,
		promotion,
		hadMistake: session.hadMistake.value,
		isMoveNew: tools.isMoveNew,
	});

	if (result.kind === "mistake") {
		registerMistake({ ...tools, target });
		session.status.value = "wrong";
		session.statusMessage.value = {
			key: "training.prompt.tryInstead",
			params: { move: target.san },
		};
		session.resetKey.value += 1;
		return;
	}

	tools.reviewMove({ move: result.move, result: result.review });
	session.sessionReviews.value += 1;
	tools.chooseNextCard();
}

function revealTrainingMove(tools: MoveTools) {
	const { session } = tools;
	const target = playableTarget(session, tools.targetMove.value);
	if (!target) return;

	registerMistake({ ...tools, target });
	session.status.value = "wrong";
	session.statusMessage.value = {
		key: "training.prompt.playMove",
		params: { move: target.san },
	};
}

export function useTrainingMoves(tools: MoveTools) {
	return {
		playMove: (move: { from: string; to: string; promotion?: string }) =>
			playTrainingMove({ ...move, ...tools }),
		revealMove: () => revealTrainingMove(tools),
	};
}
