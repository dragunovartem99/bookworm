import { afterEach, describe, expect, it, vi } from "vitest";

import { parseStudy } from "./repertoire";
import * as studyLib from "./study";
import { importStudiesByIds } from "./study-batch-import";

const study = parseStudy({ id: "study001", url: "", pgn: "1. e4 *", now: new Date(0) });

afterEach(() => vi.restoreAllMocks());

describe("batch study import", () => {
	it("keeps successful imports and reports every completed task", async () => {
		vi.spyOn(studyLib, "fetchStudy").mockImplementation(({ input }) => {
			if (input === "bad") return Promise.reject(new Error("missing"));
			return Promise.resolve({ ...study, id: input });
		});
		const progress: number[] = [];

		const result = await importStudiesByIds({
			ids: ["good-1", "bad", "good-2"],
			accessToken: "token",
			onProgress: (done) => progress.push(done),
		});

		expect(result.failed).toBe(1);
		expect(result.imported.map((item) => item.id).toSorted()).toEqual(["good-1", "good-2"]);
		expect(progress).toEqual([1, 2, 3]);
	});
});
