import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, effectScope, nextTick, ref } from "vue";

import { parseStudy, positionAtPath } from "../lib/repertoire";
import type { Study } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTrainingPersistence } from "./useTrainingPersistence";

afterEach(() => vi.unstubAllGlobals());

describe("useTrainingPersistence study re-sync", () => {
	it("rebinds the current target position to a replaced chapter tree without resetting session", async () => {
		const initial = parseStudy({
			id: "study",
			url: "",
			pgn: "1. e4 e5 2. Nf3 *",
			now: new Date(0),
		});
		const chapterRef = ref(initial.chapters[0]);
		const studyRef = ref<Study>(initial);
		const session = createTrainingSessionState();
		const chooseNextCard = vi.fn<(force: boolean) => void>();
		const scope = effectScope();

		scope.run(() => {
			useTrainingPersistence({
				study: computed(() => studyRef.value),
				currentChapter: computed(() => chapterRef.value),
				selectedColor: ref("white"),
				session,
				chooseNextCard,
				walkToPosition: (_position, onArrive) => onArrive(),
				invalidate: () => {},
				runOpponent: () => Promise.resolve(),
				getToken: () => 0,
			});
		});
		chooseNextCard.mockClear();

		const position = positionAtPath({ chapter: initial.chapters[0]!, path: ["0"] })!;
		session.currentPosition.value = position;
		session.targetMoveId.value = position.moves[0]!.id;
		session.sessionReviews.value = 5;
		session.status.value = "ready";

		const updated = parseStudy({
			id: "study",
			url: "",
			pgn: "1. e4 e5 2. Nf3 *",
			now: new Date(5000),
		});
		studyRef.value = updated;
		chapterRef.value = updated.chapters[0]!;
		await nextTick();

		expect(session.currentPosition.value).not.toBe(position);
		expect(session.currentPosition.value?.path.map((move) => move.id)).toEqual(["0"]);
		expect(session.targetMoveId.value).toBe(position.moves[0]!.id);
		expect(session.sessionReviews.value).toBe(5);
		expect(chooseNextCard).not.toHaveBeenCalled();
		scope.stop();
	});
});
