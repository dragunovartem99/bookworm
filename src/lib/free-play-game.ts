import { Chess } from "chess.js";

import type { MaiaClient } from "../composables/useMaiaClient";
import { isPlayersTurn } from "./free-play";
import { createFreePlayGameActions } from "./free-play-actions";
import { createOpponentRunner } from "./free-play-opponent";
import { createFreePlayStore } from "./free-play-store";
import type { FreePlaySnapshot } from "./free-play-store";
import type { BoardColor } from "./types";

export function createFreePlayGame(options: {
	client: MaiaClient;
	getColor: () => BoardColor;
	getElo: () => number;
	moveDelayMs: number;
	emit: (snapshot: FreePlaySnapshot) => void;
}) {
	const { client, getColor, getElo, moveDelayMs, emit } = options;
	const store = createFreePlayStore(emit);
	const gameRef = { current: new Chess() };
	let startFen = "";
	let epoch = 0;
	const opponent = createOpponentRunner({
		client,
		store,
		getGame: () => gameRef.current,
		getColor,
		getElo,
		moveDelayMs,
		isActive: (token) => token === epoch && store.get().active,
	});

	return createFreePlayGameActions({
		store,
		gameRef,
		opponent,
		isPlayersTurn: (fen) => isPlayersTurn(fen, getColor()),
		invalidate: () => (epoch += 1),
		nextToken: () => (epoch += 1),
		startFen: {
			get: () => startFen,
			set: (value: string) => {
				startFen = value;
			},
		},
		disposeClient: () => client.dispose(),
	});
}
