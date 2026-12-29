import { describe, expect, it } from "vitest";

import type { MaiaClient } from "../composables/useMaiaClient";
import { createFreePlayGame } from "./free-play-game";
import type { FreePlaySnapshot } from "./free-play-store";

describe("createFreePlayGame stop and resume", () => {
	it("keeps the game on stop and continues it on resume without resetting", async () => {
		let snapshot: FreePlaySnapshot | undefined;
		const client: MaiaClient = {
			ready: () => Promise.resolve(),
			move: () => Promise.resolve({ from: "e7", to: "e5" }),
			dispose: () => {},
		};
		const game = createFreePlayGame({
			client,
			getColor: () => "white",
			getElo: () => 1500,
			moveDelayMs: 0,
			emit: (next) => {
				snapshot = next;
			},
		});

		game.start("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
		game.begin();
		game.playMove({ from: "e2", to: "e4" });
		expect(snapshot?.moves).toEqual(["e4"]);

		game.stop();
		expect(snapshot?.active).toBe(false);

		game.resume();
		expect(snapshot?.active).toBe(true);
		await new Promise((resolve) => setTimeout(resolve, 20));

		// Maia's cancelled reply was requested again on resume, game not restarted.
		expect(snapshot?.moves).toEqual(["e4", "e5"]);
		game.dispose();
	});
});
