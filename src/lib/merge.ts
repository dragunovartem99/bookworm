import type { Chapter, RepertoireMove, Study } from "./types";

const sameMove = (a: RepertoireMove, b: RepertoireMove) =>
	a.from === b.from && a.to === b.to && a.promotion === b.promotion;

function claimId({ id, usedIds }: { id: string; usedIds: Set<string> }): string {
	let candidate = id;
	let suffix = 1;

	while (usedIds.has(candidate)) candidate = `${id}-new-${suffix++}`;
	usedIds.add(candidate);
	return candidate;
}

function addNewMove({
	move,
	usedIds,
}: {
	move: RepertoireMove;
	usedIds: Set<string>;
}): RepertoireMove {
	return {
		...move,
		id: claimId({ id: move.id, usedIds }),
		children: move.children.map((child) => addNewMove({ move: child, usedIds })),
	};
}

function mergeMoves({
	previous,
	incoming,
	usedIds,
}: {
	previous: RepertoireMove[];
	incoming: RepertoireMove[];
	usedIds: Set<string>;
}): RepertoireMove[] {
	const merged = incoming.map((move) => {
		const old = previous.find((candidate) => sameMove(candidate, move));
		if (!old) return addNewMove({ move, usedIds });

		return {
			...move,
			id: old.id,
			comment: move.comment ?? old.comment,
			children: mergeMoves({ previous: old.children, incoming: move.children, usedIds }),
		};
	});
	const oldOnly = previous.filter((old) => !incoming.some((move) => sameMove(old, move)));

	return [...merged, ...oldOnly];
}

function mergeChapter({ previous, incoming }: { previous: Chapter; incoming: Chapter }): Chapter {
	if (previous.fen !== incoming.fen) return incoming;

	const usedIds = new Set<string>();
	const register = (moves: RepertoireMove[]) => {
		for (const move of moves) {
			usedIds.add(move.id);
			register(move.children);
		}
	};
	register(previous.moves);

	return {
		...incoming,
		moves: mergeMoves({ previous: previous.moves, incoming: incoming.moves, usedIds }),
	};
}

export function mergeStudies({ previous, incoming }: { previous: Study; incoming: Study }): Study {
	const chapters = incoming.chapters.map((chapter) => {
		const old = previous.chapters.find((candidate) => candidate.id === chapter.id);
		return old ? mergeChapter({ previous: old, incoming: chapter }) : chapter;
	});
	const oldOnly = previous.chapters.filter(
		(old) => !incoming.chapters.some((chapter) => chapter.id === old.id)
	);

	return { ...incoming, chapters: [...chapters, ...oldOnly] };
}
