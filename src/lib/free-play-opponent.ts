import type { Chess } from "chess.js";

import type { MaiaClient } from "../composables/useMaiaClient";
import { outcomeMessage } from "./free-play";
import type { createFreePlayStore } from "./free-play-store";
import { takeOpponentTurn } from "./free-play-turn";
import type { BoardColor } from "./types";

export function createOpponentRunner(deps: {
	client: MaiaClient;
	store: ReturnType<typeof createFreePlayStore>;
	getGame: () => Chess;
	getColor: () => BoardColor;
	getElo: () => number;
	moveDelayMs: number;
	isActive: (token: number) => boolean;
}) {
	let modelReady = false;

	async function ensureModel(token: number): Promise<boolean> {
		if (!modelReady) {
			deps.store.loading();
			await deps.client.ready();
			modelReady = true;
		}
		if (!deps.isActive(token)) return false;

		deps.store.thinking();
		return true;
	}

	async function advance(token: number) {
		try {
			const result = await takeOpponentTurn({
				client: deps.client,
				game: deps.getGame(),
				color: deps.getColor(),
				elo: deps.getElo(),
				moveDelayMs: deps.moveDelayMs,
				ensureReady: () => ensureModel(token),
			});
			if (!deps.isActive(token)) return;

			if (result.kind === "played") deps.store.record(result.move, deps.getGame().fen());
			if (deps.getGame().isGameOver()) {
				deps.store.finish(outcomeMessage(deps.getGame(), deps.getColor()));
			} else {
				deps.store.readyForPlayer();
			}
		} catch {
			if (deps.isActive(token)) deps.store.error();
		}
	}

	return { advance };
}
