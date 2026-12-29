import { afterEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";

import * as accountLib from "../lib/lichess-account";
import type { LichessStudySummary } from "../lib/lichess-account";
import type { Study } from "../lib/types";
import { usePickerList } from "./usePickerList";

const items: LichessStudySummary[] = [
	{ id: "study001", title: "First", createdAt: 1, updatedAt: 1 },
	{ id: "study002", title: "Second", createdAt: 1, updatedAt: 2 },
];
const imported: Study = {
	id: "study001",
	url: "",
	title: "First",
	importedAt: "2026-01-01",
	chapters: [],
};

afterEach(() => vi.restoreAllMocks());

describe("picker list actions", () => {
	it("filters and updates selection without allowing imported studies", async () => {
		vi.spyOn(accountLib, "fetchOwnerStudies").mockResolvedValue(items);
		const list = usePickerList({
			studies: computed(() => [imported]),
			username: computed(() => "Alice"),
			accessToken: () => "token",
		});
		await list.loadList();

		expect(list.selected.value).toEqual({ study001: false, study002: true });
		list.query.value = "second";
		list.selectAllFiltered();
		list.toggle("study002");
		list.toggle("study001");
		expect(list.selectedIds.value).toEqual([]);

		list.clearSelection();
		expect(list.selected.value).toEqual({});
	});

	it("surfaces list loading failures", async () => {
		vi.spyOn(accountLib, "fetchOwnerStudies").mockRejectedValue(new Error("unavailable"));
		const list = usePickerList({
			studies: computed(() => []),
			username: computed(() => "Alice"),
			accessToken: () => "token",
		});

		await list.loadList();
		expect(list.error.value).toBe("unavailable");
		expect(list.loading.value).toBe(false);
	});
});
