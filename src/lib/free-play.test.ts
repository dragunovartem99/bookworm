import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";

import { isPlayersTurn, isPromotionTarget, outcomeMessage } from "./free-play";

describe("free-play helpers", () => {
	it("detects whose turn it is", () => {
		const fen = new Chess().fen();
		expect(isPlayersTurn(fen, "white")).toBe(true);
		expect(isPlayersTurn(fen, "black")).toBe(false);
	});

	it("detects only legal promotions as promotion targets", () => {
		const fen = "r6k/1P6/8/8/8/8/8/7K w - - 0 1";
		expect(isPromotionTarget({ fen, from: "b7", to: "a8" })).toBe(true);
		expect(isPromotionTarget({ fen, from: "b7", to: "b8" })).toBe(true);
		expect(isPromotionTarget({ fen, from: "h1", to: "h8" })).toBe(false);
	});

	it("reports checkmate from the player's perspective and draws", () => {
		const mate = new Chess("7k/6Q1/5K2/8/8/8/8/8 b - - 0 1");
		expect(outcomeMessage(mate, "white").key).toBe("freePlay.won");
		expect(outcomeMessage(mate, "black").key).toBe("freePlay.lost");

		const stalemate = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
		expect(outcomeMessage(stalemate, "white").key).toBe("freePlay.stalemate");

		const bare = new Chess("7k/8/5K2/8/8/8/8/8 w - - 0 1");
		expect(outcomeMessage(bare, "white").key).toBe("freePlay.insufficient");
	});
});
