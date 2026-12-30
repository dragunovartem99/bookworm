import type { ComputedRef } from "vue";

import { positionAfterMove } from "../lib/repertoire";
import { resolveTrainingMove } from "../lib/training-move";
import type { RepertoireMove, ReviewResult, TrainingPosition } from "../lib/types";
import type { TrainingSessionState } from "./createTrainingSessionState";

type MoveTools = {
	session: TrainingSessionState;
	targetMove?: ComputedRef<RepertoireMove | undefined>;
	reviewMove: (review: { move: RepertoireMove; result: ReviewResult }) => void;
	isMoveNew: (move: RepertoireMove) => boolean;
	runOpponent: (token: number) => Promise<void>;
	getToken: () => number;
};

function playablePosition(session: TrainingSessionState) {
	const playable = ["learn", "ready", "wrong"].includes(session.status.value);
	return playable ? session.currentPosition.value : undefined;
}

function registerMistake({ move, session, reviewMove }: MoveTools & { move?: RepertoireMove }) {
	if (!move || session.hadMistake.value) return;

	session.hadMistake.value = true;
	reviewMove({ move, result: "failed" });
	session.sessionReviews.value += 1;
}

function advancePosition({
	position,
	move,
	session,
}: MoveTools & { position: TrainingPosition; move: RepertoireMove }) {
	session.currentPosition.value = positionAfterMove({ position, move });
	session.targetMoveId.value = undefined;
}

function playTrainingMove({
	from,
	to,
	promotion,
	...tools
}: { from: string; to: string; promotion?: string } & MoveTools) {
	const { session } = tools;
	const position = playablePosition(session);
	if (!position) return;

	const result = resolveTrainingMove({
		position,
		from,
		to,
		promotion,
		hadMistake: session.hadMistake.value,
		targetMove: tools.targetMove?.value,
		isMoveNew: tools.isMoveNew,
		eligibleMoves: (pos) => pos.moves,
	});

	if (result.kind === "mistake") {
		registerMistake({ ...tools, move: result.target });
		session.status.value = "wrong";
		session.statusMessage.value = {
			key: "training.prompt.tryInstead",
			params: { move: result.target?.san ?? "" },
		};
		session.resetKey.value += 1;
		return;
	}

	tools.reviewMove({ move: result.move, result: result.review });
	session.sessionReviews.value += 1;
	advancePosition({ ...tools, position, move: result.move });
	session.status.value = "opponent";
	void tools.runOpponent(tools.getToken());
}

function revealTrainingMove(tools: MoveTools) {
	const { session } = tools;
	const position = playablePosition(session);
	if (!position) return;

	const target = tools.targetMove?.value ?? position.moves[0];
	registerMistake({ ...tools, move: target });
	session.status.value = "wrong";
	session.statusMessage.value = {
		key: "training.prompt.playMove",
		params: { move: target?.san ?? "" },
	};
}

export function useTrainingMoves(tools: MoveTools) {
	return {
		playMove: (move: { from: string; to: string; promotion?: string }) =>
			playTrainingMove({ ...move, ...tools }),
		revealMove: () => revealTrainingMove(tools),
	};
}
