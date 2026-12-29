import { describe, expect, it } from "vitest";

import { reviewLocalCard } from "./local-edits";
import { emptyOutbox } from "./outbox";
import { emptyState } from "./storage";
import { runSyncEngine } from "./sync-engine";
import { cardKey } from "./sync-test-client";
import type { SyncResponse } from "./sync-types";

describe("sync engine batches", () => {
	it("uses the latest study state across batches in one engine run", async () => {
		let current = { state: emptyState(), outbox: emptyOutbox() };
		const remote = {
			studyId: "study001",
			title: "Sicilian",
			color: "white" as const,
			updatedAt: 100,
		};
		const responses: SyncResponse[] = [
			{
				seq: 1,
				studies: [{ ...remote, deleted: true }],
				progress: [],
				resets: [],
			},
			{
				seq: 2,
				studies: [{ ...remote, deleted: false, updatedAt: 200 }],
				progress: [],
				resets: [],
			},
		];
		let calls = 0;
		const result = await runSyncEngine({
			sessionToken: "token",
			cursor: 0,
			getCurrent: () => current,
			applyRound: (next) => {
				current = next;
			},
			push: () => {
				const response = responses[calls++]!;
				if (calls === 1) {
					current = reviewLocalCard({ ...current, key: cardKey, result: "recalled" });
				}
				return Promise.resolve(response);
			},
		});

		expect(calls).toBe(2);
		expect(result.removeIds).toEqual([]);
		expect(result.fetchIds).toEqual(["study001"]);
		expect(result.fetchStudies[0]?.updatedAt).toBe(200);
	});
});
