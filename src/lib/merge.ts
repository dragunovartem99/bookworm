import type { Chapter, RepertoireMove, Study } from "./types";

const sameMove = ({ a, b }: { a: RepertoireMove; b: RepertoireMove }) =>
	a.from === b.from && a.to === b.to && a.promotion === b.promotion;

function collectIds({ moves, ids }: { moves: RepertoireMove[]; ids: Set<string> }) {
	for (const move of moves) {
		ids.add(move.id);
		collectIds({ moves: move.children, ids });
	}
}

function createMoveMerger(usedIds: Set<string>) {
	function claimId(base: string): string {
		let candidate = base;
		let suffix = 1;

		while (usedIds.has(candidate)) candidate = `${base}-new-${suffix++}`;
		usedIds.add(candidate);

		return candidate;
	}

	function addFresh(move: RepertoireMove): RepertoireMove {
		return {
			...move,
			id: claimId(move.id),
			children: move.children.map(addFresh),
		};
	}

	function mergeMoves({
		previous,
		incoming,
	}: {
		previous: RepertoireMove[];
		incoming: RepertoireMove[];
	}): RepertoireMove[] {
		return incoming.map((move) => {
			const old = previous.find((candidate) => sameMove({ a: candidate, b: move }));
			if (!old) return addFresh(move);

			return {
				...move,
				id: old.id,
				children: mergeMoves({ previous: old.children, incoming: move.children }),
			};
		});
	}

	return { addFresh, mergeMoves };
}

function mergeChapter({ previous, incoming }: { previous?: Chapter; incoming: Chapter }): Chapter {
	const usedIds = new Set<string>();
	if (previous) collectIds({ moves: previous.moves, ids: usedIds });

	const merger = createMoveMerger(usedIds);

	if (!previous || previous.fen !== incoming.fen) {
		return { ...incoming, moves: incoming.moves.map(merger.addFresh) };
	}

	return {
		...incoming,
		moves: merger.mergeMoves({ previous: previous.moves, incoming: incoming.moves }),
	};
}

export function mergeStudies({ previous, incoming }: { previous: Study; incoming: Study }): Study {
	return {
		...incoming,
		chapters: incoming.chapters.map((chapter) =>
			mergeChapter({
				previous: previous.chapters.find((candidate) => candidate.id === chapter.id),
				incoming: chapter,
			})
		),
	};
}
