import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { parseStudy } from "../lib/repertoire";
import { loadSessionSnapshot, saveSessionSnapshot } from "../lib/training-session-store";
import type { TrainingSessionSnapshot } from "../lib/training-session-store";
import type { Study } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTrainingPersistence } from "./useTrainingPersistence";

const study: Study = {
	...parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) }),
	url: "",
};
const chapter = study.chapters[0]!;

function snapshot(
	path: string[],
	overrides: Partial<TrainingSessionSnapshot> = {}
): TrainingSessionSnapshot {
	return {
		version: 1,
		studyId: study.id,
		importedAt: study.importedAt,
		chapterId: chapter.id,
		color: "white",
		path,
		status: "learn",
		statusMessage: { key: "training.prompt.playMove", params: { move: "d4" } },
		hadMistake: false,
		sessionReviews: 7,
		visitedFens: [],
		...overrides,
	};
}

function restore(path: string[], overrides: Partial<TrainingSessionSnapshot> = {}) {
	const data = new Map<string, string>();
	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => data.set(key, value),
	});
	saveSessionSnapshot(snapshot(path, overrides));
	const session = createTrainingSessionState();
	const chooseNextCard = vi.fn<() => void>();
	const persistence = useTrainingPersistence({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		session,
		restorePosition: ({ position, snapshot: saved }) => {
			session.currentPosition.value = position;
			session.status.value = saved.status;
			session.statusMessage.value = saved.statusMessage;
			session.sessionReviews.value = saved.sessionReviews;
		},
		runOpponent: () => Promise.resolve(),
		getToken: () => 0,
		invalidate: vi.fn<() => void>(),
		chooseNextCard,
	});

	return { ...persistence, data, session, chooseNextCard };
}

afterEach(() => vi.unstubAllGlobals());

describe("useTrainingPersistence", () => {
	it.each([{ path: [] }, { path: ["0", "0.0"] }])(
		"restores $path without choosing another card",
		({ path }) => {
			const { data, session, chooseNextCard } = restore(path);

			expect(session.currentPosition.value?.path.map((move) => move.id)).toEqual(path);
			expect(session.sessionReviews.value).toBe(7);
			expect(chooseNextCard).not.toHaveBeenCalled();
			expect(loadSessionSnapshot(snapshot(path))?.path).toEqual(path);
			expect(data.size).toBe(1);
		}
	);

	it.each(["complete", "caughtUp"] as const)(
		"restores the %s summary status instead of auto-starting a card after reload",
		(status) => {
			const { session, chooseNextCard } = restore(["0"], {
				status,
				statusMessage: { key: "training.prompt.endOfLine" },
			});

			expect(session.status.value).toBe(status);
			expect(session.currentPosition.value?.path.map((move) => move.id)).toEqual(["0"]);
			expect(chooseNextCard).not.toHaveBeenCalled();
		}
	);

	it("restarts from a fresh card instead of restoring the saved snapshot", () => {
		const { restartTraining, session, chooseNextCard } = restore([]);
		chooseNextCard.mockClear();
		chooseNextCard.mockImplementation(() => {
			session.sessionReviews.value = 0;
		});

		restartTraining();

		expect(session.sessionReviews.value).toBe(0);
		expect(session.currentPosition.value).toBeNull();
		expect(chooseNextCard).toHaveBeenCalledOnce();
	});
});
