import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, effectScope, nextTick, ref } from "vue";

import { parseStudy, positionAtPath } from "../lib/repertoire";
import type { Study } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTrainingPersistence } from "./useTrainingPersistence";

afterEach(() => vi.unstubAllGlobals());

describe("useTrainingPersistence study re-sync", () => {
	it("keeps session state when chapter objects are replaced by a study re-sync", async () => {
		vi.stubGlobal("sessionStorage", {
			getItem: () => null,
			setItem: () => {},
		});
		const initial = parseStudy({
			id: "study",
			url: "",
			pgn: "1. e4 e5 2. Nf3 *",
			now: new Date(0),
		});
		const chapterRef = ref(initial.chapters[0]);
		const studyRef = ref<Study>(initial);
		const session = createTrainingSessionState();
		const chooseNextCard = vi.fn<() => void>();
		const scope = effectScope();

		scope.run(() => {
			useTrainingPersistence({
				study: computed(() => studyRef.value),
				currentChapter: computed(() => chapterRef.value),
				selectedColor: ref("white"),
				session,
				restorePosition: () => {},
				runOpponent: () => Promise.resolve(),
				getToken: () => 0,
				invalidate: vi.fn<() => void>(),
				chooseNextCard,
			});
		});
		chooseNextCard.mockClear();
		const path = ["0"];
		const position = positionAtPath({ chapter: initial.chapters[0]!, path })!;
		session.currentPosition.value = position;
		session.sessionReviews.value = 5;

		const updated = parseStudy({
			id: "study",
			url: "",
			pgn: "1. e4 e5 2. Nf3 *",
			now: new Date(5000),
		});
		studyRef.value = updated;
		chapterRef.value = updated.chapters[0]!;
		await nextTick();

		expect(session.currentPosition.value?.path.map((move) => move.id)).toEqual(path);
		expect(session.currentPosition.value?.fen).toBe(position.fen);
		expect(session.sessionReviews.value).toBe(5);
		expect(chooseNextCard).not.toHaveBeenCalled();
		scope.stop();
	});
});
