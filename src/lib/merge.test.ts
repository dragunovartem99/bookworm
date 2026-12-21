import { describe, expect, it } from "vitest";

import { mergeStudies } from "./merge";
import { parseStudy } from "./study-parser";

function study({ pgn, importedAt }: { pgn: string; importedAt: string }) {
	return parseStudy({
		id: "abcd1234",
		url: "https://lichess.org/study/abcd1234",
		pgn,
		now: new Date(importedAt),
	});
}

const oldPgn = `[StudyName "Study"]
[ChapterName "One"]
[ChapterURL "https://lichess.org/study/abcd1234/efgh5678"]

1. e4 e5 (1... c5) 2. Nf3 *`;

const newPgn = `[StudyName "Study"]
[ChapterName "One"]
[ChapterURL "https://lichess.org/study/abcd1234/efgh5678"]

1. e4 c6 (1... c5 2. Nc3) (1... e5 2. Nf3 Nc6) *`;

describe("mergeStudies", () => {
	it("keeps IDs and old branches while adding new moves", () => {
		const previous = study({ pgn: oldPgn, importedAt: "2026-01-01T00:00:00.000Z" });
		const incoming = study({ pgn: newPgn, importedAt: "2026-01-02T00:00:00.000Z" });
		const merged = mergeStudies({ previous, incoming });
		const e4 = merged.chapters[0]?.moves[0];

		expect(e4?.id).toBe("0");
		expect(e4?.children.map((move) => move.san)).toEqual(["c6", "c5", "e5"]);
		expect(e4?.children.find((move) => move.san === "e5")?.id).toBe("0.0");
		expect(e4?.children.find((move) => move.san === "c5")?.children[0]?.san).toBe("Nc3");
		expect(e4?.children.find((move) => move.san === "c6")?.id).not.toBe("0.0");

		const ids: string[] = [];
		const collect = (moves: NonNullable<typeof e4>[]) => {
			for (const move of moves) {
				ids.push(move.id);
				collect(move.children);
			}
		};
		collect(merged.chapters[0]?.moves ?? []);

		expect(new Set(ids).size).toBe(ids.length);
		expect(merged.importedAt).toBe(incoming.importedAt);
	});
});
