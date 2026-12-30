import type { Config } from "@lichess-org/chessground/config";
import type { DrawBrushes, DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";

import type { BoardColor, HintArrow } from "./types";

const HINT_BRUSHES: DrawBrushes = {
	green: { key: "g", color: "#15781b", opacity: 1, lineWidth: 10 },
	red: { key: "r", color: "#882020", opacity: 1, lineWidth: 10 },
	blue: { key: "b", color: "#003088", opacity: 1, lineWidth: 10 },
	yellow: { key: "y", color: "#e68f00", opacity: 1, lineWidth: 10 },
	new: { key: "new", color: "#003088", opacity: 1, lineWidth: 10 },
	review: { key: "review", color: "#e68f00", opacity: 1, lineWidth: 10 },
	learned: { key: "learned", color: "#3a3632", opacity: 0.6, lineWidth: 11 },
};

export function arrowShapes(hintArrows: HintArrow[]): DrawShape[] {
	return hintArrows.map(({ move, status }) => ({
		orig: move.from as Key,
		dest: move.to as Key,
		brush: status,
	}));
}

function premovableConfig({
	premoveEnabled,
	onPremove,
	onPremoveCancel,
}: {
	premoveEnabled: boolean;
	onPremove: (move: { from: string; to: string }) => void;
	onPremoveCancel: () => void;
}): Config["premovable"] {
	return {
		enabled: premoveEnabled,
		showDests: true,
		castle: true,
		events: {
			set: (from, to) => onPremove({ from: from as string, to: to as string }),
			unset: () => onPremoveCancel(),
		},
	};
}

export function boardConfig({
	fen,
	orientation,
	dests: targets,
	interactive,
	premoveEnabled,
	lastMove,
	hintArrows,
	onAfter,
	onPremove,
	onPremoveCancel,
}: {
	fen: string;
	orientation: BoardColor;
	dests: Map<string, string[]>;
	interactive: boolean;
	premoveEnabled: boolean;
	lastMove: { from: string; to: string } | null;
	hintArrows: HintArrow[];
	onAfter: (from: string, to: string) => void;
	onPremove: (move: { from: string; to: string }) => void;
	onPremoveCancel: () => void;
}): Config {
	const dests = new Map<Key, Key[]>();
	for (const [from, squares] of targets) dests.set(from as Key, squares as Key[]);

	return {
		fen,
		orientation,
		turnColor: fen.split(" ")[1] === "w" ? "white" : "black",
		coordinates: true,
		autoCastle: true,
		lastMove: lastMove ? ([lastMove.from, lastMove.to] as [Key, Key]) : undefined,
		highlight: { lastMove: true, check: true },
		animation: { enabled: true, duration: 180 },
		movable: {
			free: false,
			color: interactive || premoveEnabled ? orientation : undefined,
			dests,
			showDests: true,
			events: { after: (from, to) => onAfter(from as string, to as string) },
		},
		premovable: premovableConfig({ premoveEnabled, onPremove, onPremoveCancel }),
		drawable: { enabled: false, brushes: HINT_BRUSHES, autoShapes: arrowShapes(hintArrows) },
	};
}
