import { toFigurines } from "./notation";
import type { TrainingPosition } from "./types";

export type TraceMove = {
	id: string;
	san: string;
	number: number;
	white: boolean;
	label: string;
	current: boolean;
};

export function traceLabel(move: TraceMove): string {
	return `${move.number}${move.white ? "." : "…"} ${toFigurines(move.san)}`;
}

export function buildTrace({
	chapterFen,
	position,
}: {
	chapterFen: string;
	position?: TrainingPosition;
}): TraceMove[] {
	const path = position?.path ?? [];
	const fen = chapterFen.split(" ");
	const firstTurn = fen[1] ?? "w";
	const firstNumber = Number(fen[5] ?? 1);

	return path.map((move, index) => {
		const white = index % 2 === 0 ? firstTurn === "w" : firstTurn === "b";
		const number = firstNumber + Math.floor((index + (firstTurn === "b" ? 1 : 0)) / 2);

		return {
			id: move.id,
			san: move.san,
			number,
			white,
			label: white || index === 0 ? `${number}${white ? "." : "…"}` : "",
			current: index === path.length - 1,
		};
	});
}
