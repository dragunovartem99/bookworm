import { Chess } from "chess.js";

import type { MaiaClient } from "../composables/useMaiaClient";
import { isPlayersTurn, outcomeMessage, tryPlayerMove } from "./free-play";
import { createFreePlayStore } from "./free-play-store";
import type { FreePlaySnapshot } from "./free-play-store";
import { takeOpponentTurn } from "./free-play-turn";
import type { BoardMoveInput } from "./maia/position";
import type { BoardColor } from "./types";

export function createFreePlayGame({
	client,
	getColor,
	getElo,
	moveDelayMs,
	emit,
}: {
	client: MaiaClient;
	getColor: () => BoardColor;
	getElo: () => number;
	moveDelayMs: number;
	emit: (snapshot: FreePlaySnapshot) => void;
}) {
	const store = createFreePlayStore(emit);
	let game = new Chess();
	let startFen = "";
	let epoch = 0;
	let modelReady = false;

	async function ensureModel(token: number) {
		if (!modelReady) {
			store.loading();
			await client.ready();
			modelReady = true;
		}
		if (token !== epoch || !store.get().active) return false;

		store.thinking();
		return true;
	}

	async function advance(token: number) {
		try {
			const result = await takeOpponentTurn({
				client,
				game,
				color: getColor(),
				elo: getElo(),
				moveDelayMs,
				ensureReady: () => ensureModel(token),
			});
			if (token !== epoch || !store.get().active) return;

			if (result.kind === "played") store.record(result.move, game.fen());
			if (game.isGameOver()) store.finish(outcomeMessage(game, getColor()));
			else store.readyForPlayer();
		} catch {
			if (token === epoch && store.get().active) store.error();
		}
	}

	const actions = {
		start(positionFen: string) {
			epoch += 1;
			game = new Chess(positionFen);
			startFen = positionFen;
			store.patch({
				active: true,
				phase: "setup",
				moves: [],
				lastMove: null,
				fen: game.fen(),
				statusMessage: { key: "freePlay.setupPrompt" },
			});
		},
		begin() {
			if (!store.get().active || store.get().phase !== "setup") return;
			epoch += 1;
			if (isPlayersTurn(game.fen(), getColor())) store.readyForPlayer();
			else void advance(epoch);
		},
		playMove(move: BoardMoveInput) {
			if (!store.get().active || store.get().phase !== "playing") return;
			const played = tryPlayerMove({ game, move });
			if (!played) return;
			epoch += 1;
			store.record(played, game.fen());
			void advance(epoch);
		},
		restart() {
			if (store.get().active) actions.start(startFen);
		},
		stop() {
			if (!store.get().active) return;
			epoch += 1;
			store.patch({ active: false, phase: "playing" });
		},
		dispose() {
			epoch += 1;
			client.dispose();
		},
	};

	return actions;
}
