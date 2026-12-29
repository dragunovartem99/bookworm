import { beforeEach, describe, expect, it } from "vitest";
import { computed } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import type { BoardColor, Study } from "../lib/types";
import {
	activeLibraryState,
	commitSyncState,
	loadOutboxForUser,
	loadStateForUser,
} from "../lib/user-storage";
import { useStudySelection } from "./useStudySelection";

function makeStudy(id: string, color?: BoardColor): Study {
	return {
		id,
		url: `https://lichess.org/study/${id}`,
		title: id,
		color,
		importedAt: "2026-01-01T00:00:00.000Z",
		chapters: [
			{ id: `${id}-1`, title: "First", fen: "start", moves: [] },
			{ id: `${id}-2`, title: "Second", fen: "start", moves: [] },
		],
	};
}

function seed(studies: Study[], activeStudyId?: string) {
	commitSyncState(null, {
		state: { ...emptyState(), studies, activeStudyId },
		outbox: emptyOutbox(),
	});
}

function selection() {
	return useStudySelection({
		state: activeLibraryState,
		studies: computed(() => activeLibraryState.value.studies),
	});
}

beforeEach(() => resetUserStorageForTests());

describe("study selection commands", () => {
	it("selects a study, chapter and color through one command", () => {
		seed([makeStudy("alpha", "white"), makeStudy("beta", "white")], "alpha");
		const current = selection();

		current.selectStudy({ studyId: "beta", chapterId: "beta-2", color: "black" });

		expect(current.activeStudyId.value).toBe("beta");
		expect(current.selectedChapterId.value).toBe("beta-2");
		expect(current.selectedColor.value).toBe("black");
		expect(loadStateForUser(null)).toMatchObject({
			activeStudyId: "beta",
			preferences: { chapterId: "beta-2", color: "black" },
		});
		expect(loadOutboxForUser(null).studies["beta"]?.value).toMatchObject({
			studyId: "beta",
			color: "black",
			deleted: false,
		});
	});

	it("writes direct color and chapter changes back to the same state", () => {
		seed([makeStudy("alpha", "white")], "alpha");
		const current = selection();

		current.selectedColor.value = "black";
		current.selectedChapterId.value = "alpha-2";

		expect(loadStateForUser(null).studies[0]?.color).toBe("black");
		expect(loadStateForUser(null).preferences).toEqual({
			chapterId: "alpha-2",
			color: "black",
		});
	});
});

describe("study selection synchronization", () => {
	it("derives selection from a replacement user state without stale refs", () => {
		seed([makeStudy("alpha", "white")], "alpha");
		const current = selection();

		seed([makeStudy("beta", "black")], "beta");

		expect(current.activeStudyId.value).toBe("beta");
		expect(current.selectedChapterId.value).toBe("beta-1");
		expect(current.selectedColor.value).toBe("black");
		expect(current.currentChapter.value?.id).toBe("beta-1");
	});

	it("reconciles invalid persisted selection after a sync or account switch", () => {
		seed([makeStudy("alpha"), makeStudy("beta", "black")], "missing");
		const current = selection();

		current.reconcileSelection();

		expect(current.activeStudyId.value).toBe("alpha");
		expect(current.selectedChapterId.value).toBe("alpha-1");
		expect(current.selectedColor.value).toBe("white");
		expect(loadStateForUser(null).preferences.color).toBe("white");
	});
});
