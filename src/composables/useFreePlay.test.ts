import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

import { useFreePlay } from "./useFreePlay";
import type { MaiaClient } from "./useMaiaClient";

afterEach(() => {
	vi.unstubAllGlobals();
});

function stubStorage() {
	const store = new Map<string, string>();
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => void store.set(key, value),
	});
}

describe("useFreePlay", () => {
	it("waits in setup until begin, then plays with the chosen Elo", async () => {
		stubStorage();
		const requestedElos: number[] = [];
		let readyCalls = 0;
		const client: MaiaClient = {
			ready: () => {
				readyCalls += 1;
				return Promise.resolve();
			},
			move: (request) => {
				requestedElos.push(request.settings.elo);
				return Promise.resolve({ from: "e7", to: "e5" });
			},
			dispose: vi.fn<() => void>(),
		};
		const scope = effectScope();
		const freePlay = scope.run(() =>
			useFreePlay({ selectedColor: ref("white"), client, moveDelayMs: 0 })
		)!;

		freePlay.start("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1");
		freePlay.elo.value = 1950;

		expect(freePlay.isSetup.value).toBe(true);
		expect(freePlay.canMove.value).toBe(false);
		expect(readyCalls).toBe(0);

		freePlay.begin();
		await vi.waitFor(() => expect(freePlay.moves.value).toEqual(["e5"]));

		expect(requestedElos).toEqual([1950]);
		expect(readyCalls).toBe(1);
		expect(freePlay.canMove.value).toBe(true);
		scope.stop();
	});

	it("lets the player move in game and asks Maia after the player's move", async () => {
		stubStorage();
		const client: MaiaClient = {
			ready: () => Promise.resolve(),
			move: () => Promise.resolve({ from: "e7", to: "e5" }),
			dispose: vi.fn<() => void>(),
		};
		const scope = effectScope();
		const freePlay = scope.run(() =>
			useFreePlay({ selectedColor: ref("white"), client, moveDelayMs: 0 })
		)!;

		freePlay.start("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
		freePlay.begin();
		freePlay.playMove({ from: "e2", to: "e4" });

		expect(freePlay.moves.value).toEqual(["e4"]);
		expect(freePlay.canMove.value).toBe(false);

		await vi.waitFor(() => expect(freePlay.moves.value).toEqual(["e4", "e5"]));
		expect(freePlay.canMove.value).toBe(true);
		scope.stop();
	});

	it("ignores in-flight replies after stop", async () => {
		stubStorage();
		let moveStarted = false;
		let resolveMove: ((value: { from: string; to: string }) => void) | undefined;
		const slowClient: MaiaClient = {
			ready: () => Promise.resolve(),
			move: () => {
				moveStarted = true;
				return new Promise((resolve) => {
					resolveMove = resolve;
				});
			},
			dispose: vi.fn<() => void>(),
		};
		const scope = effectScope();
		const freePlay = scope.run(() =>
			useFreePlay({ selectedColor: ref("white"), client: slowClient, moveDelayMs: 0 })
		)!;

		freePlay.start("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1");
		freePlay.begin();
		await vi.waitFor(() => expect(moveStarted).toBe(true));

		freePlay.stop();
		resolveMove?.({ from: "e7", to: "e5" });
		await new Promise((resolve) => {
			setTimeout(resolve, 10);
		});

		expect(freePlay.active.value).toBe(false);
		expect(freePlay.moves.value).toEqual([]);
		scope.stop();
	});
});
