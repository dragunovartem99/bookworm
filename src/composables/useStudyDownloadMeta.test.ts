import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyState } from "../lib/storage";
import * as studyLib from "../lib/study";
import { studyUpdatedMs } from "../lib/study-updates";
import * as syncApi from "../lib/sync-api";
import type { RemoteStudy, SyncResponse } from "../lib/sync-types";
import type { PersistedState, Study } from "../lib/types";
import { loadStateForUser, setActiveUserId } from "../lib/user-storage";
import { runProgressSyncRound } from "./useSyncRound";

const meta: RemoteStudy = {
	studyId: "study001",
	title: "Server chosen title",
	color: "black",
	deleted: false,
	updatedAt: Date.parse("2026-12-29T08:00:00.000Z"),
};

describe("downloaded study metadata across delayed retries", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(Date.parse("2026-12-29T10:00:00.000Z"));
		resetUserStorageForTests();
		setActiveUserId("alice");
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("keeps server color/title/updatedAt when PGN arrives on a later sync round", async () => {
		const responses: SyncResponse[] = [
			{ seq: 5, epoch: "epoch-1", studies: [meta], progress: [], resets: [] },
			{ seq: 5, epoch: "epoch-1", studies: [], progress: [], resets: [] },
		];
		vi.spyOn(syncApi, "pushServerSync").mockImplementation(() =>
			Promise.resolve(responses.shift()!)
		);

		const parsed: Study = {
			id: "study001",
			url: "https://lichess.org/study/study001",
			title: "Raw PGN title",
			color: "white",
			importedAt: "2026-12-29T12:00:00.000Z",
			updatedAt: "2026-12-29T12:00:00.000Z",
			chapters: [],
		};
		const fetchSpy = vi
			.spyOn(studyLib, "fetchStudy")
			.mockRejectedValueOnce(new Error("lichess 503"))
			.mockResolvedValueOnce(parsed);

		const pendingStudies = ref<RemoteStudy[]>([]);
		let persisted:
			| { cursor: number; epoch?: string; pendingStudies: RemoteStudy[] }
			| undefined;
		const makeOptions = () => ({
			userId: ref<string | null>("alice"),
			sessionToken: ref("tok"),
			cursor: ref(persisted?.cursor ?? 0),
			epoch: ref(persisted?.epoch ?? "epoch-1"),
			pendingStudies,
			accessToken: ref("lichess-token"),
			activeStudyId: ref(""),
			selectedChapterId: ref(""),
			onPersistMeta: (m: {
				cursor: number;
				epoch?: string;
				pendingStudies: RemoteStudy[];
			}) => {
				persisted = m;
				pendingStudies.value = m.pendingStudies;
			},
			onUnauthorized: () => {},
		});

		const first = await runProgressSyncRound(makeOptions());
		expect(first.ok).toBe(true);
		expect(first.retryAfterMs).toBe(30_000);
		expect(pendingStudies.value).toEqual([meta]);

		// Simulate reload from persisted session before retrying 30s later.
		pendingStudies.value = persisted?.pendingStudies ?? [];
		vi.advanceTimersByTime(31_000);

		const second = await runProgressSyncRound(makeOptions());
		expect(second.ok).toBe(true);
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		expect(pendingStudies.value).toEqual([]);

		const loaded = loadStateForUser("alice").studies[0];
		expect(loaded).toMatchObject({
			id: "study001",
			title: "Server chosen title",
			color: "black",
		});
		expect(studyUpdatedMs(loaded!)).toBe(meta.updatedAt);

		// Local progress is untouched by server study metadata merges.
		expect(loadStateForUser("alice").progress).toEqual(emptyState().progress);
		expect((loadStateForUser("alice") as PersistedState).version).toBe(4);
	});
});
