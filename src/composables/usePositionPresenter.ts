import type { ComputedRef, Ref } from "vue";

import { turnFromFen } from "../lib/repertoire";
import type { BoardColor, Chapter, TrainingPosition } from "../lib/types";
import type { TrainingSession } from "./useTrainingSession";

const pause = (duration: number) =>
	new Promise((resolve) => {
		window.setTimeout(resolve, duration);
	});

export function usePositionPresenter({
	session,
	currentChapter,
	selectedColor,
	getToken,
}: {
	session: TrainingSession;
	currentChapter: ComputedRef<Chapter | undefined>;
	selectedColor: Ref<BoardColor>;
	getToken: () => number;
}) {
	async function presentPosition({
		position,
		isNew,
		message,
	}: {
		position: TrainingPosition;
		isNew: boolean;
		message: string;
	}) {
		const move = position.path.at(-1);
		const userTurn = selectedColor.value === "white" ? "w" : "b";
		if (!move || turnFromFen(move.fen) !== userTurn) return;

		const token = getToken();
		const parentPath = position.path.slice(0, -1);

		session.displayFen.value =
			parentPath.at(-1)?.fen ?? currentChapter.value?.fen ?? position.fen;
		session.lastMove.value = parentPath.at(-1) ?? null;
		session.status.value = "opponent";
		session.statusMessage.value = "Opponent to move…";

		await pause(360);
		if (token !== getToken()) return;

		session.displayFen.value = position.fen;
		session.lastMove.value = move;
		session.status.value = isNew ? "learn" : "ready";
		session.statusMessage.value = message;
	}

	return { presentPosition };
}
