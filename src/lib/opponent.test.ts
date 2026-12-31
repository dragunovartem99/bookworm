import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pathStepDelay, walkPath } from "./opponent";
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
	it("has a clearly slower finish with non-decreasing step delays", () => {
		expect(pathStepDelay(0, 1)).toBe(240);
		for (const total of [2, 3, 5, 8, 12]) {
			const delays = Array.from({ length: total }, (_, i) => pathStepDelay(i, total));
			const sum = delays.reduce((a, b) => a + b, 0);

			expect(delays.at(-1)).toBe(360);
			expect(delays.at(-2)).toBe(total === 2 ? 110 : 220);
			expect(sum).toBeLessThan(1100);
			for (let i = 0; i < delays.length - 1; i++)
				expect(delays[i]).toBeLessThanOrEqual(delays[i + 1]!);
		}
	});
});

describe("walkPath", () => {
	it("plays exact path moves with ease-out timing and returns true on completion", async () => {
		const moves = positionAtPath({ chapter, path: ["0", "0.0", "0.0.0"] })!.path;
		const positions: string[] = [];
		const done = walkPath({
			position: positionAtPath({ chapter, path: [] })!,
			moves,
			active: () => true,
			onPosition: (next) => positions.push(next.fen),
		});

		await vi.advanceTimersByTimeAsync(65);
		expect(positions).toHaveLength(1);
		await vi.advanceTimersByTimeAsync(220);
		expect(positions).toHaveLength(2);
		await vi.advanceTimersByTimeAsync(400);
		expect(await done).toBe(true);
		expect(positions).toHaveLength(3);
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
