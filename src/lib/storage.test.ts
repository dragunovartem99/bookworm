import { describe, expect, it } from "vitest";

import { emptyState, parseState } from "./storage";
import { parseStudy } from "./study-parser";

const pgn = `[StudyName "Study"]
[ChapterName "One"]

1. e4 *`;

describe("parseState", () => {
	it("migrates a single-study v1 state to the study library", () => {
		const study = parseStudy({ id: "abcd1234", url: "", pgn });
		const migrated = parseState(
			JSON.stringify({
				version: 1,
				study,
				progress: {},
				preferences: { color: "white" },
			})
		);

		expect(migrated.version).toBe(3);
		expect(migrated.studies).toEqual([study]);
		expect(migrated.activeStudyId).toBe(study.id);
	});

	it("migrates position progress only to the first reply", () => {
		const study = parseStudy({
			id: "abcd1234",
			url: "",
			pgn: `[ChapterName "One"]\n\n1. e4 e5 (1... c5) *`,
		});
		const chapter = study.chapters[0]!;
		const progress = {
			[`${study.id}:${chapter.id}:black:0`]: {
				due: "2026-01-01T00:00:00.000Z",
				interval: 1,
				reviews: 1,
				lapses: 0,
			},
		};
		const migrated = parseState(
			JSON.stringify({
				version: 2,
				studies: [study],
				progress,
				preferences: { color: "white" },
			})
		);

		expect(migrated.progress[`${study.id}:${chapter.id}:black:0.0`]).toBeDefined();
		expect(migrated.progress[`${study.id}:${chapter.id}:black:0.1`]).toBeUndefined();
	});

	it("rejects unknown state versions", () => {
		expect(() => parseState("{}")).toThrow("This is not valid Bookworm data");
		expect(emptyState().studies).toEqual([]);
	});
});
