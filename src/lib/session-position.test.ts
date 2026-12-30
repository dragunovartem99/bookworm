import { describe, expect, it, vi } from "vitest";

import { createTrainingSessionState } from "../composables/createTrainingSessionState";
import { parseStudy, positionAtPath } from "./repertoire";
import { rebindSessionPosition, resetSessionPosition } from "./session-position";

const chapter = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 2. Nf3 *" }).chapters[0]!;

describe("session-position", () => {
	it("resets position, target and mistake flag", () => {
		const session = createTrainingSessionState();
		session.currentPosition.value = positionAtPath({ chapter, path: ["0"] })!;
		session.targetMoveId.value = "0.0";
		session.hadMistake.value = true;

		resetSessionPosition(session);
		expect(session.currentPosition.value).toBeNull();
		expect(session.targetMoveId.value).toBeUndefined();
		expect(session.hadMistake.value).toBe(false);
	});

	it("ignores same-tree or initial chapter emissions", () => {
		const session = createTrainingSessionState();
		const choose = vi.fn<(force: boolean) => void>();
		rebindSessionPosition(chapter, undefined, session, choose);
		rebindSessionPosition(chapter, chapter, session, choose);
		expect(choose).not.toHaveBeenCalled();
	});

	it("rebinds on replaced tree and falls back to queue when position or target is gone", () => {
		const session = createTrainingSessionState();
		const position = positionAtPath({ chapter, path: ["0"] })!;
		session.currentPosition.value = position;
		session.targetMoveId.value = position.moves[0]!.id;
		session.status.value = "ready";
		const replaced = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 2. Nf3 *" }).chapters[0]!;
		const choose = vi.fn<(force: boolean) => void>();

		rebindSessionPosition(replaced, chapter, session, choose);
		expect(session.currentPosition.value).not.toBe(position);
		expect(choose).not.toHaveBeenCalled();

		// Keep summary states untouched even without a target.
		session.targetMoveId.value = undefined;
		session.status.value = "complete";
		rebindSessionPosition(chapter, replaced, session, choose);
		expect(choose).not.toHaveBeenCalled();

		// Active card whose target vanished -> choose next card.
		session.status.value = "ready";
		rebindSessionPosition(replaced, chapter, session, choose);
		expect(choose).toHaveBeenCalledWith(false);

		// Unresolvable path -> choose next card; null current position -> also choose next.
		choose.mockClear();
		session.currentPosition.value = { ...position, path: [{ ...position.path[0]!, id: "x" }] };
		rebindSessionPosition(chapter, replaced, session, choose);
		session.currentPosition.value = null;
		rebindSessionPosition(replaced, chapter, session, choose);
		expect(choose).toHaveBeenCalledTimes(2);
	});
});
