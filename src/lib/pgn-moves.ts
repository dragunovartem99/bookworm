import { Chess } from "chess.js";
import type { Node, PgnNodeData } from "chessops/pgn";

import type { RepertoireMove } from "./types";

function cleanComment(comments?: string[]): string | undefined {
	const comment = comments
		?.join(" ")
		.replaceAll(/\[%[^\]]+\]/gu, "")
		.trim();

	return comment || undefined;
}

export function buildMoves({
	node,
	fen,
	path = "",
}: {
	node: Node<PgnNodeData>;
	fen: string;
	path?: string;
}): RepertoireMove[] {
	return node.children.map((child, index) => {
		const id = path ? `${path}.${index}` : String(index);
		const chess = new Chess(fen);
		let move;

		try {
			move = chess.move(child.data.san);
		} catch {
			throw new Error(`Could not understand the move “${child.data.san}” in this chapter`);
		}

		return {
			id,
			san: move.san,
			from: move.from,
			to: move.to,
			promotion: move.promotion,
			fen: move.after,
			comment: cleanComment(child.data.comments),
			children: buildMoves({ node: child, fen: move.after, path: id }),
		};
	});
}
