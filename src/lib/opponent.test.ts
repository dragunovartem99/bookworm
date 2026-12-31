import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	PATH_START_HOLD_MS,
	pathStepDelay,
	previewPath,
	STANDARD_ANIMATION_MS,
	walkPath,
} from "./opponent";
import { positionAtPath, parseStudy } from "./repertoire";

const chapter = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 *" })
	.chapters[0]!;

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", { setTimeout, clearTimeout });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("pathStepDelay", () => {
	it("holds intermediate positions briefly and gives the last move time for standard animation", () => {
		for (const total of [1, 2, 3, 5, 8, 12]) {
			const delays = Array.from({ length: total }, (_, i) => pathStepDelay(i, total));
			expect(delays.at(-1)).toBe(STANDARD_ANIMATION_MS);
			for (const delay of delays.slice(0, -1)) {
				expect(delay).toBeGreaterThanOrEqual(50);
				expect(delay).toBeLessThanOrEqual(75);
			}
		}
	});
});

describe("walkPath", () => {
	it("runs steps in order with onBeforeStep and returns true on completion", async () => {
		const moves = positionAtPath({ chapter, path: ["0", "0.0", "0.0.0"] })!.path;
		const positions: string[] = [];
		const steps: number[] = [];
		const done = walkPath({
			position: positionAtPath({ chapter, path: [] })!,
			moves,
			active: () => true,
			onBeforeStep: (index) => steps.push(index),
			onPosition: (next) => positions.push(next.fen),
		});

		expect(positions).toHaveLength(1);
		await vi.advanceTimersByTimeAsync(75);
		expect(positions).toHaveLength(2);
		await vi.advanceTimersByTimeAsync(75);
		expect(positions).toHaveLength(3);
		expect(positions[2]).toBe(moves.at(-1)!.fen);
		await vi.advanceTimersByTimeAsync(STANDARD_ANIMATION_MS);
		expect(await done).toBe(true);
		expect(steps).toEqual([0, 1, 2]);
	});

	it("returns false when deactivated mid-walk", async () => {
		let running = true;
		const done = walkPath({
			position: positionAtPath({ chapter, path: [] })!,
			moves: positionAtPath({ chapter, path: ["0", "0.0"] })!.path,
			active: () => running,
			onPosition: () => {},
			delayFor: () => 50,
		});

		running = false;
		await vi.advanceTimersByTimeAsync(100);
		expect(await done).toBe(false);
	});
});

describe("previewPath", () => {
	it("uses snap frames before final standard animation and restores duration", async () => {
		const moves = positionAtPath({ chapter, path: ["0", "0.0"] })!.path;
		const durations: number[] = [];
		const done = previewPath({
			position: positionAtPath({ chapter, path: [] })!,
			moves,
			active: () => true,
			onPosition: () => {},
			onAnimation: (ms) => durations.push(ms),
		});
		expect(durations).toEqual([40]);
		await vi.advanceTimersByTimeAsync(PATH_START_HOLD_MS + 2000);
		expect(await done).toBe(true);
		expect(durations).toEqual([40, 40, STANDARD_ANIMATION_MS, STANDARD_ANIMATION_MS]);
	});
});
