import { describe, expect, it } from "vitest";

import { parseStudyReference } from "./study";

describe("parseStudyReference", () => {
	it("accepts a raw study ID", () => {
		expect(parseStudyReference("abcd1234")).toEqual({
			id: "abcd1234",
			url: "https://lichess.org/study/abcd1234",
		});
	});

	it("extracts study and chapter IDs", () => {
		expect(parseStudyReference("https://lichess.org/study/abcd1234/efgh5678")).toEqual({
			id: "abcd1234",
			chapterId: "efgh5678",
			url: "https://lichess.org/study/abcd1234",
		});
	});

	it("rejects other websites and malformed URLs", () => {
		expect(() => parseStudyReference("https://example.com/study/abcd1234")).toThrow(
			"Only public Lichess studies are supported"
		);
		expect(() => parseStudyReference("not a study")).toThrow("Paste a Lichess study URL");
	});
});
