import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { parseStudy, positionAtPath } from "../lib/repertoire";
import type { Study, TrainingPosition } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTrainingPersistence } from "./useTrainingPersistence";

const study: Study = {
	...parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) }),
	url: "",
};
const chapter = study.chapters[0]!;

function mountFresh(session = createTrainingSessionState()) {
	const chooseNextCard = vi.fn<(force: boolean) => void>();
	const runOpponent = vi.fn<() => Promise<void>>(() => Promise.resolve());
	const walkToPosition = vi.fn<(pos: TrainingPosition, cb: () => void) => void>((_p, cb) => cb());
	const { restartTraining } = useTrainingPersistence({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		session,
		chooseNextCard,
		walkToPosition,
		invalidate: () => {},
		runOpponent,
		getToken: () => 0,
	});
	return { session, chooseNextCard, restartTraining, runOpponent, walkToPosition };
}

beforeEach(() => {
	const d = new Map<string, string>();
	vi.stubGlobal("sessionStorage", {
		getItem: (k: string) => d.get(k) ?? null,
		setItem: (k: string, v: string) => void d.set(k, v),
	});
});

afterEach(() => vi.unstubAllGlobals());

describe("useTrainingPersistence", () => {
	it("starts from the scheduled queue without a snapshot and resets on restart", () => {
		const { session, chooseNextCard, restartTraining } = mountFresh();
		expect(chooseNextCard).toHaveBeenCalledExactlyOnceWith(false);

		session.sessionReviews.value = 7;
		chooseNextCard.mockClear();
		restartTraining();
		expect(session.sessionReviews.value).toBe(0);
		expect(session.currentPosition.value).toBeNull();
		expect(chooseNextCard).toHaveBeenCalledExactlyOnceWith(false);
	});

	it("restores the exact saved position, target and prompt on reload", () => {
		const first = mountFresh();
		const position = positionAtPath({ chapter, path: ["0", "0.0"] })!;
		const target = position.moves[0]!;
		first.session.currentPosition.value = position;
		first.session.targetMoveId.value = target.id;
		first.session.status.value = "wrong";
		first.session.hadMistake.value = true;
		first.session.sessionReviews.value = 4;

		const fresh = mountFresh();
		expect(fresh.walkToPosition).toHaveBeenCalledTimes(1);
		expect(fresh.chooseNextCard).not.toHaveBeenCalled();
		expect(fresh.session.currentPosition.value?.path.map((m) => m.id)).toEqual(["0", "0.0"]);
		expect(fresh.session.targetMoveId.value).toBe(target.id);
		expect(fresh.session.status.value).toBe("wrong");
		expect(fresh.session.hadMistake.value).toBe(true);
		expect(fresh.session.sessionReviews.value).toBe(4);
	});

	it("finishes the opponent reply on reload if page closed during opponent turn", () => {
		const first = mountFresh();
		first.session.currentPosition.value = positionAtPath({ chapter, path: ["0"] })!;
		first.session.status.value = "opponent";

		const reloaded = mountFresh();
		expect(reloaded.runOpponent).toHaveBeenCalledTimes(1);
	});
});
