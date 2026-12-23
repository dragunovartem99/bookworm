import { parseSquare } from "chessops/util";
import { describe, expect, it } from "vitest";

import type { Candidate } from "./policy";
import { candidates, pickMove } from "./policy";
import { positionFromFen } from "./position";
import { moveIndex } from "./vocab";

const E1 = parseSquare("e1")!;
const H1 = parseSquare("h1")!;
const G1 = parseSquare("g1")!;
const F1 = parseSquare("f1")!;
const E7 = parseSquare("e7")!;
const E6 = parseSquare("e6")!;

function isCastleMove(entry: Candidate) {
	return entry.move.from === E1 && entry.move.to === H1;
}

function isKingStepMove(entry: Candidate) {
	return entry.move.from === E1 && entry.move.to === F1;
}

function isEPawnMove(entry: Candidate) {
	return entry.move.from === E7 && entry.move.to === E6;
}

describe("moveIndex", () => {
	it("uses from*64+to and Maia's promotion order", () => {
		expect(moveIndex({ from: 0, to: 1 })).toBe(1);
		expect(
			moveIndex({ from: parseSquare("a7")!, to: parseSquare("a8")!, promotion: "queen" })
		).toBe(4096);
		expect(
			moveIndex({ from: parseSquare("a7")!, to: parseSquare("a8")!, promotion: "knight" })
		).toBe(4099);
	});
});

describe("candidates", () => {
	it("expands promotions into four distinct logit indices", () => {
		const position = positionFromFen("8/P7/8/8/8/8/8/k6K w - - 0 1");
		const promos = candidates(position).filter(
			(entry) => entry.move.from === parseSquare("a7")
		);

		expect(promos.map((entry) => entry.move.promotion).toSorted()).toEqual([
			"bishop",
			"knight",
			"queen",
			"rook",
		]);
		expect(new Set(promos.map((entry) => entry.index)).size).toBe(4);
	});

	it("indexes castling by the king's landing square even though chessops uses the rook square", () => {
		const legal = candidates(positionFromFen("4k3/8/8/8/8/8/8/4K2R w K - 0 1"));
		const castle = legal.find(isCastleMove);
		const kingStep = legal.find(isKingStepMove);

		expect(castle?.index).toBe(E1 * 64 + G1);
		expect(castle?.index).not.toBe(kingStep?.index);
	});

	it("flips square indices when Black is to move", () => {
		const legal = candidates(positionFromFen("4k3/4p3/8/8/8/8/8/4K3 b - - 0 1"));
		expect(legal.find(isEPawnMove)?.index).toBe((E7 ^ 56) * 64 + (E6 ^ 56));
	});
});

describe("pickMove", () => {
	const legal = [
		{ move: { from: 0, to: 1 }, index: 1 },
		{ move: { from: 0, to: 2 }, index: 2 },
		{ move: { from: 0, to: 3 }, index: 3 },
	];
	// Softmax over [5, 4, 2] is roughly [0.705, 0.259, 0.035].
	const logits = new Float32Array(4352).map((_, i) =>
		i === 1 ? 5 : i === 2 ? 4 : i === 3 ? 2 : -100
	);
	const pick = (temperature: number, topP: number, roll: number) =>
		pickMove({ candidates: legal, logits, temperature, topP, random: () => roll });

	it("picks the argmax without randomness when temperature is 0", () => {
		expect(pick(0, 1, 0.999)).toEqual({ from: 0, to: 1 });
		expect(pick(0, 1, 0.5)).toEqual({ from: 0, to: 1 });
	});

	it("samples from the distribution at temperature above zero", () => {
		expect(pick(1, 1, 0)?.to).toBe(1);
		expect(pick(1, 1, 0.999)?.to).toBe(3);
	});

	it("cuts the tail outside topP and concentrates probabilities at lower temperature", () => {
		expect(pick(1, 0.8, 0.999)?.to).toBe(2);
		expect(pick(1, 0.6, 0.999)?.to).toBe(1);
		expect(pick(0.2, 1, 0.6)?.to).toBe(1);
	});

	it("returns undefined when there are no legal moves", () => {
		expect(
			pickMove({ candidates: [], logits, temperature: 0.5, topP: 0.9, random: () => 0.5 })
		).toBeUndefined();
	});
});
