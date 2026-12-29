import { describe, expect, it } from "vitest";

import { migrateLegacySyncRecord } from "./legacy-sync-migration";
import { emptyState } from "./storage";
import type { Study } from "./types";

const study: Study = {
	id: "study001",
	url: "",
	title: "Sicilian",
	importedAt: "2026-12-01T00:00:00.000Z",
	chapters: [],
};

const card = {
	due: "2027-01-01T00:00:00.000Z",
	interval: 3,
	reviews: 2,
	lapses: 0,
	lastReviewed: "2026-12-20T00:00:00.000Z",
};

describe("migrateLegacySyncRecord", () => {
	it("carries unpushed local edits, removals and cursor into v3 outbox without resurrecting other rows", () => {
		const migrated = migrateLegacySyncRecord(
			{
				version: 2,
				user: { id: "u1", username: "Alice" },
				sessionToken: "sess",
				sessionExpiresAt: 4_000_000_000,
				cursor: 42,
				syncedStudies: {
					study001: { title: "Sicilian", color: "white", chapterId: "", updatedAt: 100 },
					gone0001: { title: "Gone" },
				},
				syncedProgress: {
					"study001:c1:white:e2e4": card,
					"study001:c1:white:d2d4": card,
				},
			},
			{
				...emptyState(),
				studies: [study],
				progress: { "study001:c1:white:e2e4": { ...card, reviews: 5 } },
			},
			Date.parse("2026-12-29T00:00:00.000Z")
		)!;

		expect(migrated.sync.version).toBe(3);
		expect(migrated.sync.cursor).toBe(42);
		expect(migrated.sync.sessionToken).toBe("sess");
		expect(migrated.outbox.cards["study001:c1:white:e2e4"]).toMatchObject({
			reviews: 5,
			deleted: false,
		});
		expect(migrated.outbox.cards["study001:c1:white:d2d4"]?.deleted).toBe(true);
		expect(migrated.outbox.studies.gone0001?.deleted).toBe(true);
		expect(migrated.outbox.studies.study001).toBeUndefined();
	});
});
