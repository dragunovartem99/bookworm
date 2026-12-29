import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { parseStudy } from "../lib/repertoire";
import { emptyState } from "../lib/storage";
import * as studyLib from "../lib/study";
import { commitStudySelection } from "../lib/study-selection";
import { activeLibraryState, commitSyncState, loadStateForUser } from "../lib/user-storage";
import { useStudyImport } from "./useStudyImport";

const imported = parseStudy({
	id: "study001",
	url: "https://lichess.org/study/study001",
	pgn: '[StudyName "Imported"]\n[Site "https://lichess.org/study/study001/chapter1"]\n\n1. e4 *',
	now: new Date(0),
});

function setup() {
	vi.spyOn(studyLib, "fetchStudy").mockResolvedValue(imported);
	return {
		state: activeLibraryState,
		studies: computed(() => activeLibraryState.value.studies),
		selectStudy: commitStudySelection,
		studyUrl: ref(`${imported.url}/chapter1`),
		lichessAccessToken: ref(""),
		showImport: ref(true),
		error: ref(""),
	};
}

beforeEach(() => resetUserStorageForTests());
afterEach(() => {
	resetUserStorageForTests();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("study import", () => {
	it("imports and selects the requested chapter", async () => {
		const options = setup();
		const command = useStudyImport(options);

		await command.importStudy();

		const state = loadStateForUser(null);
		expect(state.studies[0]?.title).toBe("Imported");
		expect(state.activeStudyId).toBe("study001");
		expect(state.preferences.chapterId).toBe("chapter1");
		expect(options.showImport.value).toBe(false);
		expect(options.studyUrl.value).toBe("");
		expect(command.isImporting.value).toBe(false);
	});

	it("surfaces network failures without closing the import form", async () => {
		const options = setup();
		vi.mocked(studyLib.fetchStudy).mockRejectedValue(new TypeError("offline"));
		const command = useStudyImport(options);

		await command.importStudy();

		expect(options.error.value).not.toBe("");
		expect(options.showImport.value).toBe(true);
		expect(loadStateForUser(null).studies).toEqual([]);
	});

	it("leaves the current library untouched when reimport is cancelled", async () => {
		const previous = { ...imported, title: "Current" };
		commitSyncState(null, {
			state: { ...emptyState(), studies: [previous], activeStudyId: previous.id },
			outbox: emptyOutbox(),
		});
		const options = setup();
		vi.stubGlobal("window", { confirm: () => false });
		const command = useStudyImport(options);

		await command.importStudy();

		expect(loadStateForUser(null).studies[0]?.title).toBe("Current");
		expect(options.showImport.value).toBe(true);
		expect(command.isImporting.value).toBe(false);
	});
});
