import { Chess } from "chess.js";

import type { BoardColor, Chapter, RepertoireMove, TrainingCard, TrainingPosition } from "./types";

export { parseStudy } from "./study-parser";

export const turnFromFen = (fen: string) => fen.split(" ")[1] ?? "w";

export function legalDests(fen: string): Map<string, string[]> {
	const chess = new Chess(fen);
	const dests = new Map<string, string[]>();

	for (const move of chess.moves({ verbose: true })) {
		const targets = dests.get(move.from) ?? [];
		targets.push(move.to);
		dests.set(move.from, targets);
	}

	return dests;
}

function startPosition(chapter: Chapter): TrainingPosition {
	return {
		id: "start",
		fen: chapter.fen,
		moves: chapter.moves,
		path: [],
		branchLevel: 0,
	};
}

export function positionAtPath({
	chapter,
	path,
}: {
	chapter: Chapter;
	path: string[];
}): TrainingPosition | undefined {
	let position = startPosition(chapter);

	for (const id of path) {
		const move = position.moves.find((candidate) => candidate.id === id);
		if (!move) return undefined;
		position = positionAfterMove({ position, move });
	}

	return position;
}

export function chapterPositions({
	chapter,
	color,
}: {
	chapter: Chapter;
	color: BoardColor;
}): TrainingPosition[] {
	const positions: TrainingPosition[] = [];
	const turn = color === "white" ? "w" : "b";

	function visit(position: TrainingPosition) {
		if (turnFromFen(position.fen) === turn && position.moves.length > 0) {
			positions.push(position);
		}

		position.moves.forEach((move) => {
			visit(positionAfterMove({ position, move }));
		});
	}

	visit(startPosition(chapter));

	return positions;
}

export function chapterCards({
	chapter,
	color,
}: {
	chapter: Chapter;
	color: BoardColor;
}): TrainingCard[] {
	return chapterPositions({ chapter, color }).flatMap((position) =>
		position.moves.map((move) => ({ position, move }))
	);
}

export function positionAfterMove({
	position,
	move,
}: {
	position: TrainingPosition;
	move: RepertoireMove;
}): TrainingPosition {
	return {
		id: move.id,
		fen: move.fen,
		moves: move.children,
		path: [...position.path, move],
		branchLevel:
			position.branchLevel +
			(position.moves.findIndex((candidate) => candidate.id === move.id) > 0 ? 1 : 0),
	};
}
