import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchStudy, parseStudyReference } from "./study";

const pgn = `[StudyName "Private study"]
[ChapterURL "https://lichess.org/study/abcd1234/efgh5678"]

1. e4 e5 *`;

afterEach(() => {
	vi.unstubAllGlobals();
});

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
			"Only Lichess studies are supported"
		);
		expect(() => parseStudyReference("not a study")).toThrow("Paste a Lichess study URL");
	});
});

describe("fetchStudy", () => {
	it("imports a public study without an authorization header", async () => {
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response(pgn, { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);

		await expect(fetchStudy({ input: "abcd1234" })).resolves.toMatchObject({
			id: "abcd1234",
			title: "Private study",
		});
		expect(fetchMock).toHaveBeenCalledWith(
			"https://lichess.org/api/study/abcd1234.pgn",
			expect.objectContaining({
				cache: "no-store",
				headers: { Accept: "application/x-chess-pgn" },
			})
		);
	});

	it("uses the OAuth access token for a private study", async () => {
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response(pgn, { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);

		await fetchStudy({ input: "abcd1234", accessToken: "access-token" });

		expect(fetchMock).toHaveBeenCalledWith(
			"https://lichess.org/api/study/abcd1234.pgn",
			expect.objectContaining({
				cache: "no-store",
				headers: {
					Accept: "application/x-chess-pgn",
					Authorization: "Bearer access-token",
				},
			})
		);
	});

	it("explains how to recover from missing private study access", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 404 }))
		);

		await expect(fetchStudy({ input: "abcd1234" })).rejects.toThrow(
			"Study not found. Check the URL or connect Lichess for private studies"
		);
	});
});
