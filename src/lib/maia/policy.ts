import { castlingSide } from "chessops/chess";
import type { Chess } from "chessops/chess";
import type { NormalMove, Role } from "chessops/types";
import { kingCastlesTo } from "chessops/util";

import { moveIndex } from "./vocab";

export type Candidate = { move: NormalMove; index: number };

export type PolicyOptions = {
	temperature: number;
	topP: number;
};

const PROMOTION_ROLES: Role[] = ["queen", "rook", "bishop", "knight"];

// Every legal move with its logit index. Castling is named by the king's landing square on
// Maia's board, and Black's squares are flipped the same way as the tokens.
export function candidates(position: Chess): Candidate[] {
	const flip = position.turn === "black" ? 56 : 0;
	const lastRank = position.turn === "white" ? 7 : 0;
	const result: Candidate[] = [];

	for (const [from, dests] of position.allDests()) {
		for (const to of dests) {
			if (position.board.pawn.has(from) && to >> 3 === lastRank) {
				for (const promotion of PROMOTION_ROLES) {
					result.push({
						move: { from, to, promotion },
						index: moveIndex({ from: from ^ flip, to: to ^ flip, promotion }),
					});
				}
				continue;
			}

			const move = { from, to };
			const side = castlingSide(position, move);
			const indexTo = side === undefined ? to : kingCastlesTo(position.turn, side);

			result.push({ move, index: moveIndex({ from: from ^ flip, to: indexTo ^ flip }) });
		}
	}

	return result;
}

// Follows Maia3's `sample_from_logits` (temperature 0 = argmax, optional top-p nucleus over
// legal moves), keeping the item that crosses topP so the kept mass actually reaches topP.
export function pickMove({
	candidates: legal,
	logits,
	temperature,
	topP,
	random,
}: PolicyOptions & { candidates: Candidate[]; logits: Float32Array; random: () => number }) {
	if (legal.length === 0) return undefined;

	const scores = legal.map(({ index }) => (logits[index] ?? -Infinity) / (temperature || 1));
	const best = Math.max(...scores);

	if (temperature <= 0) return legal[scores.indexOf(best)]?.move;

	const weights = scores.map((score) => Math.exp(score - best));
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	const probs = weights.map((weight) => weight / total);

	let pool = probs.map((prob, index) => ({ prob, index }));

	if (topP < 1) {
		const sorted = pool.toSorted((a, b) => b.prob - a.prob);
		const kept: { prob: number; index: number }[] = [];
		let cumulative = 0;

		for (const entry of sorted) {
			kept.push(entry);
			cumulative += entry.prob;
			if (cumulative >= topP) break;
		}

		pool = kept;
	}

	const poolTotal = pool.reduce((sum, entry) => sum + entry.prob, 0);
	let roll = random() * poolTotal;

	for (const entry of pool) {
		roll -= entry.prob;
		if (roll < 0) return legal[entry.index]?.move;
	}

	return legal[pool.at(-1)?.index ?? 0]?.move;
}
