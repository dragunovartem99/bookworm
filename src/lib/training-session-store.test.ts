import { afterEach, describe, expect, it, vi } from "vitest";

import { createTrainingSessionState } from "../composables/createTrainingSessionState";
import { parseStudy, positionAtPath } from "./repertoire";
import {
	loadSessionSnapshot,
	resolveSnapshotPosition,
	saveSessionSnapshot,
	sessionSnapshotOf,
} from "./training-session-store";
import type { TrainingSessionSnapshot } from "./training-session-store";

const context = { studyId: "s", chapterId: "c", color: "white" as const };
const chapter = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 2. Nf3 *" }).chapters[0]!;
const validSnapshot: TrainingSessionSnapshot = {
	...context,
	version: 1,
	path: ["0"],
	status: "caughtUp",
	statusMessage: { key: "x" },
	hadMistake: false,
	sessionReviews: 0,
};

function stubMap(initial: string | null = null) {
	let saved = initial;
	vi.stubGlobal("sessionStorage", {
		getItem: () => saved,
		setItem: (_k: string, v: string) => {
			saved = v;
		},
	});
	return () => saved;
}

afterEach(() => vi.unstubAllGlobals());

describe("training-session-store", () => {
	it("round-trips a snapshot and resolves its position and target", () => {
		const readSaved = stubMap();
		const session = createTrainingSessionState();
		session.currentPosition.value = positionAtPath({ chapter, path: ["0"] })!;
		session.targetMoveId.value = session.currentPosition.value.moves[0]!.id;
		session.sessionReviews.value = 3;

		saveSessionSnapshot(sessionSnapshotOf(context, session));
		expect(readSaved()).not.toBeNull();
		const loaded = loadSessionSnapshot(context)!;
		const resolved = resolveSnapshotPosition(loaded, chapter)!;

		expect(resolved.position.path.map((m) => m.id)).toEqual(["0"]);
		expect(resolved.targetMoveId).toBe(session.targetMoveId.value);
		expect(loaded.sessionReviews).toBe(3);
	});

	it("drops unknown target ids and rejects unresolvable or null paths", () => {
		const dropped = resolveSnapshotPosition(
			{ ...validSnapshot, targetMoveId: "missing" },
			chapter
		);
		expect(dropped?.targetMoveId).toBeUndefined();
		expect(
			resolveSnapshotPosition({ ...validSnapshot, path: ["99"] }, chapter)
		).toBeUndefined();
		expect(resolveSnapshotPosition({ ...validSnapshot, path: null }, chapter)).toBeUndefined();
	});

	it("rejects malformed JSON and mismatched contexts", () => {
		stubMap("not json");
		expect(loadSessionSnapshot(context)).toBeUndefined();
		stubMap(JSON.stringify(validSnapshot));
		expect(loadSessionSnapshot({ ...context, color: "black" })).toBeUndefined();
		expect(loadSessionSnapshot({ ...context, chapterId: "other" })).toBeUndefined();
	});

	it("rejects each invalid schema field and storage exceptions", () => {
		const badList = [
			{ ...validSnapshot, version: 2 },
			{ ...validSnapshot, status: "bogus" },
			{ ...validSnapshot, statusMessage: {} },
			{ ...validSnapshot, hadMistake: "no" },
			{ ...validSnapshot, sessionReviews: "3" },
			{ ...validSnapshot, path: 5 },
		];
		for (const bad of badList) {
			stubMap(JSON.stringify(bad));
			expect(loadSessionSnapshot(context)).toBeUndefined();
		}
		vi.stubGlobal("sessionStorage", {
			getItem: () => {
				throw new Error("denied");
			},
			setItem: () => {
				throw new Error("denied");
			},
		});
		expect(() => saveSessionSnapshot(validSnapshot)).not.toThrow();
		expect(loadSessionSnapshot(context)).toBeUndefined();
	});

	it("stores null path when no position is on the board", () => {
		expect(sessionSnapshotOf(context, createTrainingSessionState()).path).toBeNull();
	});
});
