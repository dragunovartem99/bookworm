import type { Move } from "chess.js";

import type { StatusMessage } from "./types";

export type FreePlayPhase = "setup" | "loading" | "thinking" | "playing" | "over" | "error";

export type FreePlaySnapshot = {
	active: boolean;
	phase: FreePlayPhase;
	startFen: string;
	fen: string;
	lastMove: { from: string; to: string; id: string } | null;
	moves: string[];
	statusMessage: StatusMessage;
};

export function initialFreePlaySnapshot(): FreePlaySnapshot {
	return {
		active: false,
		phase: "playing",
		startFen: "",
		fen: "",
		lastMove: null,
		moves: [],
		statusMessage: { key: "freePlay.setupPrompt" },
	};
}

export function createFreePlayStore(emit: (snapshot: FreePlaySnapshot) => void) {
	let state = initialFreePlaySnapshot();

	function patch(partial: Partial<FreePlaySnapshot>) {
		state = { ...state, ...partial };
		emit(state);
	}

	function record(played: Pick<Move, "from" | "to" | "san">, fen: string) {
		const moves = [...state.moves, played.san];
		patch({
			moves,
			fen,
			lastMove: { from: played.from, to: played.to, id: `${moves.length}` },
		});
	}

	function withStatus(phase: FreePlayPhase, key: string) {
		patch({ phase, statusMessage: { key } });
	}

	return {
		get: () => state,
		patch,
		record,
		finish: (message: StatusMessage) => patch({ phase: "over", statusMessage: message }),
		readyForPlayer: () => withStatus("playing", "freePlay.yourMove"),
		loading: () => withStatus("loading", "freePlay.loading"),
		thinking: () => withStatus("thinking", "freePlay.thinking"),
		error: () => withStatus("error", "freePlay.loadError"),
	};
}
