import { afterEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";

import * as accountLib from "../lib/lichess-account";
import type { LichessStudySummary } from "../lib/lichess-account";
import { usePickerList } from "./usePickerList";

function summary(id: string): LichessStudySummary {
	return { id, title: id, createdAt: 1, updatedAt: 1 };
}

function deferred() {
	let resolve!: (items: LichessStudySummary[]) => void;
	const promise = new Promise<LichessStudySummary[]>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

afterEach(() => vi.restoreAllMocks());

describe("picker list loading", () => {
	it("ignores a stale response that arrives after a newer load", async () => {
		const first = deferred();
		vi.spyOn(accountLib, "fetchOwnerStudies")
			.mockReturnValueOnce(first.promise)
			.mockResolvedValueOnce([summary("new")]);
		const list = usePickerList({
			studies: computed(() => []),
			username: computed(() => "Alice"),
			accessToken: () => "token",
		});

		const oldLoad = list.loadList();
		const newLoad = list.loadList();
		await newLoad;
		first.resolve([summary("old")]);
		await oldLoad;

		expect(list.items.value.map((item) => item.id)).toEqual(["new"]);
		expect(list.selected.value).toEqual({ new: true });
		expect(list.loading.value).toBe(false);
	});

	it("drops a response invalidated while the picker was closed", async () => {
		const request = deferred();
		vi.spyOn(accountLib, "fetchOwnerStudies").mockReturnValue(request.promise);
		const list = usePickerList({
			studies: computed(() => []),
			username: computed(() => "Alice"),
			accessToken: () => "token",
		});

		const loading = list.loadList();
		list.invalidateLoad();
		request.resolve([summary("late")]);
		await loading;

		expect(list.items.value).toEqual([]);
		expect(list.loading.value).toBe(false);
	});
});
