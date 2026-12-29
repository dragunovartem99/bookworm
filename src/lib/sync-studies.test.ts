import { describe, expect, it } from "vitest";

import { applySyncStudies, collectDirtyStudies, missingStudyIds } from "./sync-studies";
import type { RemoteStudy, SyncedStudy } from "./sync-types";
import type { Study } from "./types";

describe("sync studies merge", () => {
	it("pushes additions and tombstones and reconciles server tombstones and new studies", () => {
		const syncedStudies: Record<string, SyncedStudy> = {
			removedLocal: { title: "Old", color: "white", chapterId: "c1" },
			removedRemote: { title: "Gone", color: "black", chapterId: "c2" },
		};
		const studies = [
			{ id: "newLocal1", title: "New Sicilian" },
			{ id: "removedRemote", title: "Gone" },
		] as Study[];

		const dirty = collectDirtyStudies({ studies, syncedStudies });
		expect(dirty).toContainEqual(
			expect.objectContaining({ studyId: "removedLocal", deleted: true })
		);
		expect(dirty).toContainEqual(
			expect.objectContaining({ studyId: "newLocal1", deleted: false })
		);

		const serverStudies: RemoteStudy[] = [
			{
				studyId: "newLocal1",
				title: "New Sicilian",
				color: "white",
				chapterId: "",
				deleted: false,
			},
			{
				studyId: "removedRemote",
				title: "Gone",
				color: "black",
				chapterId: "c2",
				deleted: true,
			},
			{ studyId: "fromDevice2", title: "Ruy", color: "white", chapterId: "", deleted: false },
			{
				studyId: "removedLocal",
				title: "Old",
				color: "white",
				chapterId: "c1",
				deleted: true,
			},
		];
		const applied = applySyncStudies({ serverStudies, localStudies: studies, syncedStudies });

		expect(applied.removeIds).toEqual(["removedRemote"]);
		expect(applied.fetchIds).toEqual(["fromDevice2"]);
		expect(missingStudyIds({ studies, syncedStudies: applied.syncedStudies })).toEqual([
			"fromDevice2",
		]);
	});
});
