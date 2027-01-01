import { describe, expect, it } from "vitest";

import { emptyOutbox } from "./outbox";
import { emptyState } from "./storage";
import { upsertLocalStudies } from "./study-edits";
import { parseStudy } from "./study-parser";

const pgn = (orientation?: string, title = "Repertoire") => `[StudyName "${title}"]
[ChapterName "One"]
[ChapterURL "https://lichess.org/study/abcd1234/chapter1"]
${orientation ? `[Orientation "${orientation}"]\n` : ""}
1. e4 e5 *`;

it("sorts chapters naturally without changing source IDs", () => {
	const source = ["Line 10", "Line 2", "Атака"]
		.map((title) => `[ChapterName "${title}"]\n\n1. e4 *`)
		.join("\n\n");
	const { chapters } = parseStudy({ id: "abcd1234", url: "", pgn: source });
	expect(chapters.map(({ title, id }) => [title, id])).toEqual([
		["Атака", "abcd1234-chapter-3"],
		["Line 2", "abcd1234-chapter-2"],
		["Line 10", "abcd1234-chapter-1"],
	]);
});

describe("study PGN Orientation header", () => {
	it("uses Lichess Orientation as the initial study color", () => {
		expect(parseStudy({ id: "abcd1234", url: "", pgn: pgn("black") }).color).toBe("black");
		expect(parseStudy({ id: "abcd1234", url: "", pgn: pgn("White") }).color).toBe("white");
		expect(parseStudy({ id: "abcd1234", url: "", pgn: pgn() }).color).toBeUndefined();
		expect(parseStudy({ id: "abcd1234", url: "", pgn: pgn("sideways") }).color).toBeUndefined();
	});

	it("applies Orientation on first import but preserves later manual color over PGN refresh", () => {
		const t0 = Date.parse("2026-12-29T10:00:00Z");
		const initial = upsertLocalStudies({
			state: emptyState(),
			outbox: emptyOutbox(),
			incoming: [parseStudy({ id: "abcd1234", url: "", pgn: pgn("black") })],
			now: t0,
		});
		expect(initial.state.studies[0]?.color).toBe("black");
		expect(initial.outbox.studies.abcd1234?.value.color).toBe("black");

		const refreshed = upsertLocalStudies({
			state: initial.state,
			outbox: initial.outbox,
			incoming: [parseStudy({ id: "abcd1234", url: "", pgn: pgn("white") })],
			now: t0 + 60_000,
		});
		expect(refreshed.state.studies[0]?.color).toBe("black");
		expect(refreshed.outbox.studies.abcd1234?.value.color).toBe("black");
	});
});
