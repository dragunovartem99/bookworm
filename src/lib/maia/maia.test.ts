import { Chess } from "chess.js";
import { parseSquare } from "chessops/util";
import { describe, expect, it } from "vitest";

import { maiaMove } from "./maia";
import type { MaiaSession } from "./session";
import { moveIndex } from "./vocab";

function sessionWithBest({
	from,
	to,
	promotion,
}: {
	from: number;
	to: number;
	promotion?: Parameters<typeof moveIndex>[0]["promotion"];
}): MaiaSession & { lastElo?: number } {
	const logits = new Float32Array(4352).fill(-10);
	logits[moveIndex({ from, to, promotion })] = 10;

	const state: { lastElo?: number } = {};

	return {
		ready: async () => undefined,
		run: async ({ elo }) => {
			state.lastElo = elo;
			return logits;
		},
		get lastElo() {
			return state.lastElo;
		},
	};
}

describe("maiaMove", () => {
	it("returns a promotion in chess.js notation", async () => {
		const result = await maiaMove({
			session: sessionWithBest({
				from: parseSquare("b7")!,
				to: parseSquare("a8")!,
				promotion: "knight",
			}),
			fen: "r6k/1P6/8/8/8/8/8/7K w - - 0 1",
			elo: 1350,
			temperature: 0,
			topP: 1,
		});

		expect(result).toEqual({ from: "b7", to: "a8", promotion: "n" });
		expect(() => new Chess("r6k/1P6/8/8/8/8/8/7K w - - 0 1").move(result!)).not.toThrow();
	});

	it("converts chessops's rook-square castling to the king's landing square", async () => {
		const result = await maiaMove({
			session: sessionWithBest({ from: parseSquare("e1")!, to: parseSquare("g1")! }),
			fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
			elo: 1800,
			temperature: 0.5,
			topP: 0.9,
		});

		expect(result).toEqual({ from: "e1", to: "g1" });
	});

	it("returns undefined when the position has no legal moves", async () => {
		const result = await maiaMove({
			session: sessionWithBest({ from: 0, to: 1 }),
			fen: "7k/6Q1/5K2/8/8/8/8/8 b - - 0 1",
			elo: 1500,
			temperature: 0.5,
			topP: 0.9,
		});

		expect(result).toBeUndefined();
	});
});
