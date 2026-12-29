import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, nextTick, ref } from "vue";

import type { LichessStudySummary } from "../lib/lichess-account";
import * as intentLib from "../lib/picker-intent";
import * as importLib from "../lib/study-batch-import";
import type { StudySelectionInput } from "../lib/study-selection-state";
import type { Study } from "../lib/types";
import { usePickerList } from "./usePickerList";
import { useStudyPicker } from "./useStudyPicker";

vi.mock("./usePickerList", () => ({ usePickerList: vi.fn<typeof usePickerList>() }));

const study: Study = {
	id: "study001",
	url: "",
	title: "Study",
	importedAt: "2026-01-01",
	chapters: [],
};

function setup(token = "token") {
	const list = {
		loading: ref(false),
		items: ref<LichessStudySummary[]>([]),
		query: ref(""),
		selected: ref<Record<string, boolean>>({}),
		error: ref(""),
		filtered: computed(() => []),
		selectedIds: computed(() => ["study001"]),
		loadList: vi.fn<() => Promise<void>>(() => Promise.resolve()),
		invalidateLoad: vi.fn<() => void>(),
		selectAllFiltered: vi.fn<() => void>(),
		clearSelection: vi.fn<() => void>(),
		toggle: vi.fn<(id: string) => void>(),
	};
	vi.mocked(usePickerList).mockReturnValue(list);
	vi.spyOn(intentLib, "consumePickerIntent").mockReturnValue(false);
	const options = {
		studies: computed(() => []),
		selectStudy: vi.fn<(selection: StudySelectionInput) => void>(),
		lichessAccessToken: ref(token),
		username: computed(() => "Alice"),
		connectLichess: vi.fn<() => Promise<void>>(() => Promise.resolve()),
		syncNow: vi.fn<() => Promise<void>>(() => Promise.resolve()),
	};
	return { list, options, picker: useStudyPicker(options) };
}

afterEach(() => vi.restoreAllMocks());

describe("study picker", () => {
	it("imports selected studies and closes a successful session", async () => {
		const { picker, options } = setup();
		vi.spyOn(importLib, "importStudiesByIds").mockResolvedValue({
			imported: [study],
			failed: 0,
		});
		await picker.openPicker();
		await picker.importSelected();

		expect(options.selectStudy).toHaveBeenCalledOnce();
		expect(options.syncNow).toHaveBeenCalledOnce();
		expect(picker.open.value).toBe(false);
	});

	it("does not close a fresh modal after an older import finishes", async () => {
		const { picker } = setup();
		let resolve!: (result: { imported: Study[]; failed: number }) => void;
		vi.spyOn(importLib, "importStudiesByIds").mockReturnValue(
			new Promise((done) => {
				resolve = done;
			})
		);
		await picker.openPicker();
		const importing = picker.importSelected();

		picker.close();
		await picker.openPicker();
		resolve({ imported: [study], failed: 0 });
		await importing;
		expect(picker.open.value).toBe(true);
	});

	it("keeps the modal open with a partial-import error", async () => {
		const { picker, list } = setup();
		vi.spyOn(importLib, "importStudiesByIds").mockResolvedValue({
			imported: [study],
			failed: 1,
		});
		await picker.openPicker();
		await picker.importSelected();

		expect(picker.open.value).toBe(true);
		expect(list.error.value).not.toBe("");
		expect(list.loadList).toHaveBeenCalledTimes(2);
	});

	it("resumes picker intent after OAuth", async () => {
		const { picker, options } = setup("");
		const mark = vi.spyOn(intentLib, "markPickerIntent").mockImplementation(() => {});
		await picker.openPicker();
		expect(mark).toHaveBeenCalledOnce();
		expect(options.connectLichess).toHaveBeenCalledOnce();

		vi.spyOn(intentLib, "consumePickerIntent").mockReturnValue(true);
		options.lichessAccessToken.value = "token";
		await nextTick();
		expect(picker.open.value).toBe(true);
	});
});
