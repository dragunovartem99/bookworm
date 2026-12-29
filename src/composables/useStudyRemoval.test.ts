import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import type { Study } from "../lib/types";
import {
	activeLibraryState,
	commitSyncState,
	loadOutboxForUser,
	loadStateForUser,
} from "../lib/user-storage";
import { useStudyRemoval } from "./useStudyRemoval";
import { useStudySelection } from "./useStudySelection";

const studies: Study[] = ["study001", "study002"].map((id) => ({
	id,
	url: "",
	title: id,
	importedAt: "2026-01-01",
	chapters: [{ id: "chapter1", title: "Chapter", fen: "start", moves: [] }],
}));

beforeEach(() => {
	resetUserStorageForTests();
	commitSyncState(null, {
		state: { ...emptyState(), studies, activeStudyId: studies[0]!.id },
		outbox: emptyOutbox(),
	});
});

afterEach(() => {
	resetUserStorageForTests();
	vi.unstubAllGlobals();
});

describe("study removal", () => {
	it("removes a confirmed study and reconciles selection", () => {
		vi.stubGlobal("window", { confirm: () => true });
		const selection = useStudySelection({
			state: activeLibraryState,
			studies: computed(() => activeLibraryState.value.studies),
		});
		const showImport = ref(true);
		const command = useStudyRemoval({
			study: selection.study,
			showImport,
			reconcileSelection: selection.reconcileSelection,
		});

		command.removeStudy();

		expect(loadStateForUser(null).studies.map((study) => study.id)).toEqual(["study002"]);
		expect(selection.activeStudyId.value).toBe("study002");
		expect(loadOutboxForUser(null).studies.study001?.value.deleted).toBe(true);
		expect(showImport.value).toBe(false);
	});

	it("keeps the study when confirmation is rejected", () => {
		vi.stubGlobal("window", { confirm: () => false });
		const command = useStudyRemoval({
			study: computed(() => studies[0]),
			showImport: ref(true),
			reconcileSelection: () => {},
		});

		command.removeStudy();
		expect(loadStateForUser(null).studies).toHaveLength(2);
	});
});
