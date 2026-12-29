import { Chess } from "chess.js";

import { tryPlayerMove } from "./free-play";
import type { createFreePlayStore } from "./free-play-store";
import type { BoardMoveInput } from "./maia/position";

export function createFreePlayGameActions(deps: {
	store: ReturnType<typeof createFreePlayStore>;
	gameRef: { current: Chess };
	opponent: { advance: (token: number) => Promise<void> };
	isPlayersTurn: (fen: string) => boolean;
	invalidate: () => number;
	nextToken: () => number;
	startFen: { get: () => string; set: (value: string) => void };
	disposeClient: () => void;
}) {
	const { store, gameRef, startFen } = deps;

	function start(positionFen: string) {
		deps.invalidate();
		gameRef.current = new Chess(positionFen);
		startFen.set(positionFen);
		store.patch({
			active: true,
			phase: "setup",
			startFen: positionFen,
			moves: [],
			lastMove: null,
			fen: gameRef.current.fen(),
			statusMessage: { key: "freePlay.setupPrompt" },
		});
	}

	return {
		start,
		begin() {
			if (!store.get().active || store.get().phase !== "setup") return;
			const token = deps.nextToken();
			if (deps.isPlayersTurn(gameRef.current.fen())) store.readyForPlayer();
			else void deps.opponent.advance(token);
		},
		playMove(move: BoardMoveInput) {
			if (!store.get().active || store.get().phase !== "playing") return;
			const played = tryPlayerMove({ game: gameRef.current, move });
			if (!played) return;
			store.record(played, gameRef.current.fen());
			void deps.opponent.advance(deps.nextToken());
		},
		restart() {
			if (store.get().active) start(startFen.get());
		},
		stop() {
			if (!store.get().active) return;
			deps.invalidate();
			store.patch({ active: false });
		},
		resume() {
			if (store.get().active) return;
			store.patch({ active: true });
			if (store.get().phase === "setup" || gameRef.current.isGameOver()) return;
			if (deps.isPlayersTurn(gameRef.current.fen())) {
				store.readyForPlayer();
				return;
			}

			// Maia's reply may have been cancelled by stop(); ask for a fresh turn.
			void deps.opponent.advance(deps.nextToken());
		},
		dispose() {
			deps.invalidate();
			deps.disposeClient();
		},
	};
}
