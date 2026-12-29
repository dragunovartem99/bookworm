import { describe, expect, it } from "vitest";

import { emptyState, parseState } from "./storage";
import { parseStudy } from "./study-parser";

const pgn = `[StudyName "Study"]
[ChapterName "One"]

1. e4 *`;

describe("parseState", () => {
	it("migrates a single-study v1 state to the study library with canonical keys", () => {
		const study = parseStudy({ id: "abcd1234", url: "", pgn });
		const migrated = parseState(
			JSON.stringify({
				version: 1,
				study,
				progress: { "abcd1234:chapter-1:white:0": { due: "2026-01-01", interval: 1 } },
				preferences: { color: "white" },
			})
		);

		expect(migrated.version).toBe(4);
		expect(migrated.studies).toEqual([study]);
		expect(migrated.activeStudyId).toBe(study.id);
	});

	it("migrates v3 move-index keys to UCI path keys", () => {
		const study = parseStudy({
			id: "abcd1234",
			url: "",
			pgn: `[ChapterName "One"]\n\n1. e4 e5 (1... c5) *`,
		});
		const chapter = study.chapters[0]!;
		const card = { due: "2026-01-01T00:00:00.000Z", interval: 1, reviews: 1, lapses: 0 };
		const migrated = parseState(
			JSON.stringify({
				version: 3,
				studies: [study],
				progress: {
					[`${study.id}:${chapter.id}:black:0.0`]: card,
					[`${study.id}:${chapter.id}:black:0.1`]: card,
					[`${study.id}:${chapter.id}:black:9.9`]: card,
				},
				preferences: { color: "white" },
			})
		);

		expect(migrated.version).toBe(4);
		expect(migrated.progress[`${study.id}:${chapter.id}:black:e2e4/e7e5`]).toEqual(card);
		expect(migrated.progress[`${study.id}:${chapter.id}:black:e2e4/c7c5`]).toEqual(card);
		expect(Object.keys(migrated.progress)).toHaveLength(2);
	});

	it("rejects unknown state versions", () => {
		expect(() => parseState("{}")).toThrow("This is not valid Bookworm data");
		expect(emptyState().studies).toEqual([]);
	});
});
