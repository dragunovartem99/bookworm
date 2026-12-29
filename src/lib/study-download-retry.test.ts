import { afterEach, describe, expect, it, vi } from "vitest";

import * as studyLib from "./study";
import { retryMissingStudyDownloads } from "./study-download-retry";
import type { Study } from "./types";

afterEach(() => {
	vi.restoreAllMocks();
});

function runBackoffRetry() {
	return retryMissingStudyDownloads({
		userId: "backoff-user",
		ids: ["study001"],
		accessToken: "",
		isCurrent: () => true,
		onDownloaded: () => {},
	});
}

describe("missing study download batches", () => {
	it("schedules the remaining IDs after a successful capped batch", async () => {
		vi.spyOn(studyLib, "fetchStudy").mockImplementation(({ input }) =>
			Promise.resolve({
				id: input,
				url: `https://lichess.org/study/${input}`,
				title: input,
				importedAt: "2026-12-29T10:00:00.000Z",
				chapters: [],
			})
		);
		const ids = Array.from({ length: 21 }, (_, index) => `study${index}`);
		const downloaded: string[] = [];
		const onDownloaded = (study: Study) => downloaded.push(study.id);

		const first = await retryMissingStudyDownloads({
			userId: "alice",
			ids,
			accessToken: "",
			isCurrent: () => true,
			onDownloaded,
		});
		expect(first).toEqual({ retryDelayMs: 0 });
		expect(downloaded).toHaveLength(20);

		const second = await retryMissingStudyDownloads({
			userId: "alice",
			ids: ids.filter((id) => !downloaded.includes(id)),
			accessToken: "",
			isCurrent: () => true,
			onDownloaded,
		});
		expect(second).toEqual({});
		expect(downloaded).toHaveLength(21);
	});

	it("keeps the backoff delay when no failed ID is eligible yet", async () => {
		const fetchSpy = vi.spyOn(studyLib, "fetchStudy").mockRejectedValue(new Error("offline"));

		const first = await runBackoffRetry();
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		expect(first.retryDelayMs).toBeGreaterThan(0);
		expect(first.retryDelayMs).toBeLessThanOrEqual(30_000);
		const retry = await runBackoffRetry();
		expect(retry.retryDelayMs).toBeGreaterThan(0);
		expect(retry.retryDelayMs).toBeLessThanOrEqual(30_000);
		expect(fetchSpy).toHaveBeenCalledTimes(1);
	});
});
