import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { parseStudy } from "../lib/repertoire";
import { emptyState } from "../lib/storage";
import * as studyLib from "../lib/study";
import { activeLibraryState, commitSyncState, loadStateForUser } from "../lib/user-storage";
import { useStudySync } from "./useStudySync";

beforeEach(() => resetUserStorageForTests());
afterEach(() => {
	resetUserStorageForTests();
	vi.restoreAllMocks();
});

describe("study refresh", () => {
	it("preserves a valid chapter and falls back when it disappears", async () => {
		const base = parseStudy({
			id: "study001",
			url: "https://lichess.org/study/study001",
			pgn: '[Site "https://lichess.org/study/study001/chapter1"]\n\n1. e4 *',
			now: new Date(0),
		});
		const first = base.chapters[0]!;
		const second = { ...first, id: "chapter2", title: "Second" };
		const local = {
			...base,
			title: "Local",
			color: "black" as const,
			chapters: [first, second],
		};
		const incoming = { ...base, title: "Fresh", chapters: [first, second] };
		commitSyncState(null, {
			state: {
				...emptyState(),
				studies: [local],
				activeStudyId: local.id,
				preferences: { color: "black", chapterId: second.id },
			},
			outbox: emptyOutbox(),
		});
		vi.spyOn(studyLib, "fetchStudy")
			.mockResolvedValueOnce(incoming)
			.mockResolvedValueOnce({ ...incoming, chapters: [first] });
		const selectedChapterId = ref(second.id);
		const command = useStudySync({
			state: activeLibraryState,
			study: computed(() => activeLibraryState.value.studies[0]),
			selectedChapterId,
			lichessAccessToken: ref(""),
			error: ref(""),
		});

		await command.syncStudy();
		expect(selectedChapterId.value).toBe(second.id);
		expect(loadStateForUser(null).studies[0]).toMatchObject({
			title: "Fresh",
			color: "black",
		});

		await command.syncStudy();
		expect(selectedChapterId.value).toBe(first.id);
		expect(command.isSyncing.value).toBe(false);
	});

	it("reports refresh failures and clears the loading state", async () => {
		const base = parseStudy({
			id: "study001",
			url: "https://lichess.org/study/study001",
			pgn: "1. e4 *",
			now: new Date(0),
		});
		commitSyncState(null, {
			state: { ...emptyState(), studies: [base], activeStudyId: base.id },
			outbox: emptyOutbox(),
		});
		vi.spyOn(studyLib, "fetchStudy").mockRejectedValue(new Error("refresh failed"));
		const error = ref("");
		const command = useStudySync({
			state: activeLibraryState,
			study: computed(() => base),
			selectedChapterId: ref(base.chapters[0]!.id),
			lichessAccessToken: ref(""),
			error,
		});

		await command.syncStudy();
		expect(error.value).toBe("refresh failed");
		expect(command.isSyncing.value).toBe(false);
	});
});
