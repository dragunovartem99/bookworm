import { describe, expect, it, vi } from "vitest";

import { boardConfig } from "./board-config";
import type { RepertoireMove } from "./types";

const move: RepertoireMove = {
	id: "e4",
	san: "e4",
	from: "e2",
	to: "e4",
	fen: "fen",
	children: [],
};

describe("board config", () => {
	it("maps interaction, hints and callbacks into Chessground config", () => {
		const onAfter = vi.fn<(from: string, to: string) => void>();
		const onPremove = vi.fn<(move: { from: string; to: string }) => void>();
		const onPremoveCancel = vi.fn<() => void>();
		const config = boardConfig({
			fen: "fen w - - 0 1",
			orientation: "white",
			dests: new Map([["e2", ["e4"]]]),
			interactive: true,
			premoveEnabled: true,
			lastMove: move,
			hintArrows: [{ move, status: "new" }],
			onAfter,
			onPremove,
			onPremoveCancel,
		});

		expect(config).toMatchObject({
			turnColor: "white",
			lastMove: ["e2", "e4"],
			movable: { color: "white" },
		});
		expect(config.drawable?.autoShapes).toEqual([{ orig: "e2", dest: "e4", brush: "new" }]);
		config.movable?.events?.after?.("e2", "e4", { premove: false });
		config.premovable?.events?.set?.("g1", "f3");
		config.premovable?.events?.unset?.();
		expect(onAfter).toHaveBeenCalledWith("e2", "e4");
		expect(onPremove).toHaveBeenCalledWith({ from: "g1", to: "f3" });
		expect(onPremoveCancel).toHaveBeenCalledOnce();
	});
});
