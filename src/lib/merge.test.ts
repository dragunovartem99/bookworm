import { describe, expect, it } from "vitest";

import { mergeStudies } from "./merge";
import { chapterCards } from "./repertoire";
import { cardKey } from "./scheduler";
import { parseStudy } from "./study-parser";
import type { CardProgress, RepertoireMove } from "./types";

function study(body: string, { headers = "", importedAt = "2026-01-01T00:00:00.000Z" } = {}) {
	return parseStudy({
		id: "abcd1234",
		url: "https://lichess.org/study/abcd1234",
		pgn: `[ChapterName "One"]\n[ChapterURL "https://lichess.org/study/abcd1234/chapter1"]\n${headers}\n${body}`,
		now: new Date(importedAt),
	});
}

const moveIds = (moves: RepertoireMove[]): string[] =>
	moves.flatMap((move) => [move.id, ...moveIds(move.children)]);

const progressEntry: CardProgress = {
	due: "2026-01-05T00:00:00.000Z",
	interval: 3,
	reviews: 2,
	lapses: 0,
};

const withSecondChapter = (body: string) =>
	`${body}\n\n[ChapterName "Two"]\n[ChapterURL "https://lichess.org/study/abcd1234/chapter2"]\n\n1. d4 d5 *`;

describe("mergeStudies", () => {
	it("follows Lichess order, keeps surviving move IDs and gives new moves non-colliding IDs", () => {
		const previous = study("1. e4 e5 (1... c5) 2. Nf3 *");
		const incoming = study("1. e4 c6 (1... c5 2. Nc3) (1... e5 2. Nf3 Nc6) *", {
			importedAt: "2026-01-02T00:00:00.000Z",
		});
		const merged = mergeStudies({ previous, incoming });
		const chapter = merged.chapters[0]!;
		const e4 = chapter.moves[0]!;
		const [c6, c5, e5] = e4.children;
		const oldIds = moveIds(previous.chapters[0]!.moves);
		const allIds = moveIds(chapter.moves);

		expect(merged.importedAt).toBe(incoming.importedAt);
		expect(e4.id).toBe("0");
		expect(e4.children.map((move) => move.san)).toEqual(["c6", "c5", "e5"]);
		expect(e5?.id).toBe("0.0");
		expect(e5?.children[0]?.children.map((move) => move.san)).toEqual(["Nc6"]);
		expect(c5?.id).toBe("0.1");
		expect(c5?.children.map((move) => move.san)).toEqual(["Nc3"]);
		expect(allIds).toHaveLength(new Set(allIds).size);
		expect(oldIds).not.toContain(c6?.id);
		expect(oldIds).not.toContain(e5?.children[0]?.children[0]?.id);
	});

	it("prunes deleted branches and chapters while leaving progress and surviving cards intact", () => {
		const previous = study(withSecondChapter("1. e4 e5 (1... c5 2. Nf3 d6) 2. Nf3 *"));
		const incoming = parseStudy({
			id: "abcd1234",
			url: "https://lichess.org/study/abcd1234",
			pgn: `[ChapterName "Renamed"]\n[ChapterURL "https://lichess.org/study/abcd1234/chapter1"]\n\n1. e4 c5 2. Nf3 { tip } *`,
			now: new Date("2026-01-02T00:00:00.000Z"),
		});
		const merged = mergeStudies({ previous, incoming });
		const chapter = merged.chapters[0]!;
		const progress = {
			[cardKey({ studyId: merged.id, chapterId: chapter.id, color: "black", moveId: "0.1" })]:
				progressEntry,
		};
		const blackCards = chapterCards({ chapter, color: "black" });
		const c5Card = blackCards.find((card) => card.move.san === "c5")!;

		expect(merged.chapters.map((item) => item.id)).toEqual(["chapter1"]);
		expect(chapter.title).toBe("Renamed");
		expect(chapter.moves[0]?.children.map((move) => move.san)).toEqual(["c5"]);
		expect(chapter.moves[0]?.children[0]?.children[0]).toMatchObject({
			san: "Nf3",
			comment: "tip",
		});
		expect(c5Card.move.id).toBe("0.1");
		expect(
			progress[
				cardKey({
					studyId: merged.id,
					chapterId: chapter.id,
					color: "black",
					moveId: c5Card.move.id,
				})
			]
		).toBe(progressEntry);
		expect(blackCards.some((card) => card.move.san === "e5")).toBe(false);
	});

	it("clears removed comments and gives fresh IDs when chapter FEN changes", () => {
		const previous = study("1. e4 { old note } *");
		const withoutComment = mergeStudies({ previous, incoming: study("1. e4 *") });
		expect(withoutComment.chapters[0]?.moves[0]).toMatchObject({ id: "0", san: "e4" });
		expect(withoutComment.chapters[0]?.moves[0]?.comment).toBeUndefined();

		const reRooted = mergeStudies({
			previous,
			incoming: study("1. Kb2 *", { headers: '[FEN "8/8/8/8/8/8/8/K6k w - - 0 1"]' }),
		});
		expect(reRooted.chapters[0]?.fen).toContain("K6k");
		expect(reRooted.chapters[0]?.moves[0]?.id).not.toBe("0");
	});
});
