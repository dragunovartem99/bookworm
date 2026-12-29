import { afterEach, describe, expect, it } from "vitest";
import { computed } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import { activeLibraryState, commitSyncState, loadStateForUser } from "../lib/user-storage";
import { useStudySelection } from "./useStudySelection";

afterEach(() => resetUserStorageForTests());

describe("empty study selection", () => {
	it("clears stale selection when the library becomes empty", () => {
		commitSyncState(null, {
			state: {
				...emptyState(),
				studies: [
					{
						id: "alpha",
						url: "",
						title: "Alpha",
						importedAt: "2026-01-01",
						chapters: [{ id: "alpha-1", title: "First", fen: "start", moves: [] }],
					},
				],
				activeStudyId: "alpha",
			},
			outbox: emptyOutbox(),
		});
		const current = useStudySelection({
			state: activeLibraryState,
			studies: computed(() => activeLibraryState.value.studies),
		});
		commitSyncState(null, {
			state: {
				...emptyState(),
				activeStudyId: "alpha",
				preferences: { color: "white", chapterId: "alpha-1" },
			},
			outbox: emptyOutbox(),
		});

		current.reconcileSelection();

		expect(current.activeStudyId.value).toBe("");
		expect(current.selectedChapterId.value).toBe("");
		expect(current.study.value).toBeUndefined();
		expect(loadStateForUser(null).activeStudyId).toBe("");
		expect(loadStateForUser(null).preferences.chapterId).toBeUndefined();
	});
});
