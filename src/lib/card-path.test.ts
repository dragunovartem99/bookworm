import { describe, expect, it } from "vitest";

import { moveProgressKey, uciPathMap } from "./card-path";
import { parseStudy } from "./study-parser";

const url = "https://lichess.org/study/abcd1234";

describe("moveProgressKey", () => {
	it("keeps canonical keys stable when variations are reordered or inserted earlier", () => {
		const before = parseStudy({
			id: "abcd1234",
			url,
			pgn: `[ChapterName "One"]\n\n1. e4 e5 (1... c5) 2. Nf3 *`,
		});
		const after = parseStudy({
			id: "abcd1234",
			url,
			pgn: `[ChapterName "One"]\n\n1. d4 (1. e4 e5 (1... c5) 2. Nf3) d5 *`,
		});
		const chapter = before.chapters[0]!;
		const nf3 = chapter.moves[0]!.children[0]!.children[0]!;

		expect(nf3.san).toBe("Nf3");
		const beforeKey = moveProgressKey({
			studyId: before.id,
			chapter,
			color: "white",
			moveId: nf3.id,
		});
		const uciPath = [...uciPathMap(after.chapters[0]!).values()].find((p) =>
			p.endsWith("e2e4/e7e5/g1f3")
		);

		expect(uciPath).toBe("e2e4/e7e5/g1f3");
		expect(beforeKey.endsWith(":white:e2e4/e7e5/g1f3")).toBe(true);
	});
});
