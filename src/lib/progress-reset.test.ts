import { describe, expect, it } from "vitest";

import {
	withoutChapterProgress,
	withoutOrphanedStudyProgress,
	withoutStudyProgress,
} from "./progress-reset";
import { parseStudy } from "./study-parser";
import type { CardProgress } from "./types";

const card: CardProgress = {
	due: "2026-01-01T00:00:00.000Z",
	interval: 1,
	reviews: 1,
	lapses: 0,
};

describe("withoutOrphanedStudyProgress", () => {
	it("drops progress of removed moves and chapters while keeping surviving and other studies", () => {
		const study = parseStudy({
			id: "abcd1234",
			url: "https://lichess.org/study/abcd1234",
			pgn: `[ChapterURL "https://lichess.org/study/abcd1234/chapter1"]\n\n1. e4 e5 *`,
		});
		const progress = {
			"abcd1234:chapter1:white:e2e4": card,
			"abcd1234:chapter1:white:d2d4": card,
			"abcd1234:chapter1:black:e2e4/e7e5": card,
			"abcd1234:chapter2:white:e2e4": card,
			"other:chapter1:white:e2e4": card,
		};

		expect(withoutOrphanedStudyProgress({ progress, study })).toEqual({
			"abcd1234:chapter1:white:e2e4": card,
			"abcd1234:chapter1:black:e2e4/e7e5": card,
			"other:chapter1:white:e2e4": card,
		});
	});
});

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
