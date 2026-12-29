import { cardKey } from "./scheduler";
import type { BoardColor, Chapter, RepertoireMove } from "./types";

const uciCache = new WeakMap<Chapter, Map<string, string>>();

// Canonical UCI path from chapter start (e.g. "e2e4/e7e5/g1f3"): stable across
// devices and branch reorderings, unlike positional PGN indices.
export function uciPathMap(chapter: Chapter): Map<string, string> {
	const cached = uciCache.get(chapter);
	if (cached) return cached;

	const map = new Map<string, string>();
	const visit = (moves: RepertoireMove[], prefix: string) => {
		for (const move of moves) {
			const uci = `${move.from}${move.to}${move.promotion ?? ""}`;
			const path = prefix ? `${prefix}/${uci}` : uci;
			map.set(move.id, path);
			visit(move.children, path);
		}
	};
	visit(chapter.moves, "");
	uciCache.set(chapter, map);

	return map;
}

export function moveProgressKey({
	studyId,
	chapter,
	color,
	moveId,
}: {
	studyId: string;
	chapter: Chapter | undefined;
	color: BoardColor;
	moveId: string;
}): string {
	const uci = chapter ? uciPathMap(chapter).get(moveId) : undefined;
	return cardKey({ studyId, chapterId: chapter?.id ?? "", color, moveId: uci ?? moveId });
}

export function findMoveById({
	moves,
	id,
}: {
	moves: RepertoireMove[];
	id: string;
}): RepertoireMove | undefined {
	for (const move of moves) {
		if (move.id === id) return move;
		const found = findMoveById({ moves: move.children, id });
		if (found) return found;
	}

	return undefined;
}
