import { describe, expect, it } from "vitest";

import { defaultSelection, filterStudyList, withFilteredSelected } from "./study-selection";

const items = [
	{ id: "aaaaaaaa", title: "Sicilian Najdorf", createdAt: 1, updatedAt: 30 },
	{ id: "bbbbbbbb", title: "Italian Game", createdAt: 2, updatedAt: 20 },
	{ id: "cccccccc", title: "Najdorf lines", createdAt: 3, updatedAt: 10 },
];

describe("study selection helpers", () => {
	it("preselects only studies not already in the library and filters by title", () => {
		const selected = defaultSelection({ items, importedIds: new Set(["bbbbbbbb"]) });
		expect(selected).toEqual({ aaaaaaaa: true, bbbbbbbb: false, cccccccc: true });

		const filtered = filterStudyList({ items, query: "najdorf" });
		expect(filtered.map((item) => item.id)).toEqual(["aaaaaaaa", "cccccccc"]);
	});

	it("selects all filtered new studies without dropping prior choices", () => {
		const selected = defaultSelection({ items, importedIds: new Set(["bbbbbbbb"]) });
		const filtered = filterStudyList({ items, query: "italian" });
		const merged = withFilteredSelected({
			selected: { ...selected, aaaaaaaa: false },
			filtered,
			importedIds: new Set(["bbbbbbbb"]),
		});
		expect(merged["bbbbbbbb"]).toBe(false);
		expect(merged["aaaaaaaa"]).toBe(false);
	});
});
