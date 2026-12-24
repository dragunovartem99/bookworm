import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { parseStudy } from "../lib/repertoire";
import { loadSessionSnapshot, saveSessionSnapshot } from "../lib/training-session-store";
import type { TrainingSessionSnapshot } from "../lib/training-session-store";
import type { Study } from "../lib/types";
import { useTrainingPersistence } from "./useTrainingPersistence";
import { useTrainingSession } from "./useTrainingSession";

const study: Study = {
	...parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) }),
	url: "",
};
const chapter = study.chapters[0]!;

function snapshot(path: string[]): TrainingSessionSnapshot {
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
	};
}

function restore(path: string[]) {
	const data = new Map<string, string>();
	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => data.set(key, value),
	});
	saveSessionSnapshot(snapshot(path));
	const session = useTrainingSession();
	const chooseNextCard = vi.fn<() => void>();

	return { ...runPersistence({ session, chooseNextCard }), data, session, chooseNextCard };
}

function runPersistence({
	session,
	chooseNextCard,
}: {
	session: ReturnType<typeof useTrainingSession>;
	chooseNextCard: () => void;
}) {
	return useTrainingPersistence({
		study: computed(() => study),
		currentChapter: computed(() => chapter),
		selectedColor: ref("white"),
		session,
		restorePosition: ({ position, snapshot: saved }) => {
			session.currentPosition.value = position;
			session.status.value = saved.status;
			session.sessionReviews.value = saved.sessionReviews;
		},
		runOpponent: () => Promise.resolve(),
		getToken: () => 0,
		invalidate: vi.fn<() => void>(),
		chooseNextCard,
	});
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

	it("restarts from a fresh card instead of restoring the saved snapshot", () => {
		const { session } = restore([]);
		const chooseNextCard = vi.fn<() => void>(() => {
			session.sessionReviews.value = 0;
		});
		const { restartTraining } = runPersistence({ session, chooseNextCard });
		chooseNextCard.mockClear();
		session.sessionReviews.value = 7;

		restartTraining();

		expect(session.sessionReviews.value).toBe(0);
		expect(session.currentPosition.value).toBeNull();
		expect(chooseNextCard).toHaveBeenCalledOnce();
	});
});
