import { describe, expect, it } from "vitest";

import { withoutChapterProgress, withoutStudyProgress } from "./progress-reset";
import type { CardProgress } from "./types";

const card: CardProgress = {
	due: "2026-01-01T00:00:00.000Z",
	interval: 1,
	reviews: 1,
	lapses: 0,
};

describe("progress reset", () => {
	it("clears a study without touching other studies with a shared id prefix", () => {
		const progress = {
			"study-1:ch-1:white:0": card,
			"study-1:ch-2:black:1": card,
			"study-10:ch-1:white:0": card,
		};

		expect(withoutStudyProgress({ progress, studyId: "study-1" })).toEqual({
			"study-10:ch-1:white:0": card,
		});
	});

	it("clears a chapter for both colors only inside its study", () => {
		const progress = {
			"s1:c1:white:0": card,
			"s1:c1:black:0.1": card,
			"s1:c11:white:0": card,
			"s1:c2:white:0": card,
			"s2:c1:white:0": card,
		};

		expect(withoutChapterProgress({ progress, studyId: "s1", chapterId: "c1" })).toEqual({
			"s1:c11:white:0": card,
			"s1:c2:white:0": card,
			"s2:c1:white:0": card,
		});
	});
});
