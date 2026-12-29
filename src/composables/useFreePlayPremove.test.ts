import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

import { useFreePlay } from "./useFreePlay";
import type { MaiaClient } from "./useMaiaClient";

afterEach(() => {
	vi.unstubAllGlobals();
});

function stubStorage() {
	vi.stubGlobal("localStorage", {
		getItem: () => null,
		setItem: () => {},
	});
}

function setup({ client, moveDelayMs = 10 }: { client: MaiaClient; moveDelayMs?: number }) {
	stubStorage();
	const scope = effectScope();
	const freePlay = scope.run(() =>
		useFreePlay({ selectedColor: ref("white"), client, moveDelayMs })
	)!;
	freePlay.start("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
	freePlay.begin();

	return { freePlay, stop: () => scope.stop() };
}

describe("free-play premoves", () => {
	it("plays a queued premove after Maia's reply and continues the game", async () => {
		const move = vi
			.fn<MaiaClient["move"]>()
			.mockResolvedValueOnce({ from: "e7", to: "e5" })
			.mockResolvedValue({ from: "b8", to: "c6" });
		const client: MaiaClient = {
			ready: () => Promise.resolve(),
			move,
			dispose: vi.fn<() => void>(),
		};
		const { freePlay, stop } = setup({ client, moveDelayMs: 20 });

		freePlay.playMove({ from: "e2", to: "e4" });
		expect(freePlay.canPremove.value).toBe(true);
		freePlay.setPremove({ from: "g1", to: "f3" });

		await vi.waitFor(() => expect(freePlay.moves.value).toEqual(["e4", "e5", "Nf3", "Nc6"]));
		expect(freePlay.premove.value).toBeNull();
		expect(freePlay.canMove.value).toBe(true);
		stop();
	});

	it("silently drops an illegal premove and leaves the turn to the player", async () => {
		const client: MaiaClient = {
			ready: () => Promise.resolve(),
			move: () => Promise.resolve({ from: "e7", to: "e5" }),
			dispose: vi.fn<() => void>(),
		};
		const { freePlay, stop } = setup({ client });

		freePlay.playMove({ from: "e2", to: "e4" });
		freePlay.setPremove({ from: "e2", to: "e5" });

		await vi.waitFor(() => expect(freePlay.canMove.value).toBe(true));
		expect(freePlay.moves.value).toEqual(["e4", "e5"]);
		expect(freePlay.premove.value).toBeNull();

		freePlay.playMove({ from: "g1", to: "f3" });
		expect(freePlay.moves.value).toEqual(["e4", "e5", "Nf3"]);
		stop();
	});
});
