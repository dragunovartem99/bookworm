import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { parseStudy } from "../lib/repertoire";
import type { Study } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useTrainingPersistence } from "./useTrainingPersistence";

const study: Study = {
	...parseStudy({ id: "study", url: "", pgn: "1. e4 e5 2. Nf3 *", now: new Date(0) }),
	url: "",
};

afterEach(() => vi.unstubAllGlobals());

function setup() {
	const session = createTrainingSessionState();
	session.sessionReviews.value = 7;
	const chooseNextCard = vi.fn<(force: boolean) => void>();
	const chapterRef = ref(study.chapters[0]);
	const persistence = useTrainingPersistence({
		study: computed(() => study),
		currentChapter: computed(() => chapterRef.value),
		selectedColor: ref("white"),
		session,
		chooseNextCard,
		invalidate: () => {},
	});

	return { ...persistence, session, chooseNextCard };
}

describe("useTrainingPersistence", () => {
	it("starts directly from the scheduled queue on mount", () => {
		const { chooseNextCard } = setup();
		expect(chooseNextCard).toHaveBeenCalledExactlyOnceWith(false);
	});

	it("restarts from the scheduled queue and resets the session counter", () => {
		const { restartTraining, session, chooseNextCard } = setup();
		chooseNextCard.mockClear();

		restartTraining();

		expect(session.sessionReviews.value).toBe(0);
		expect(session.currentPosition.value).toBeNull();
		expect(chooseNextCard).toHaveBeenCalledExactlyOnceWith(false);
	});
});
