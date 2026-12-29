import { describe, expect, it } from "vitest";

import { reviewLocalCard } from "./local-edits";
import { emptyOutbox } from "./outbox";
import { emptyState } from "./storage";
import { removeLocalStudy, upsertLocalStudies } from "./study-edits";
import { applyEngineResponse } from "./sync-response-apply";
import { cardKey, makeSyncClient, testStudy } from "./sync-test-client";
import { createSyncTestServer } from "./sync-test-server";

const t0 = Date.parse("2026-12-29T09:00:00Z");
const remoteCard = {
	cardKey,
	dueAt: t0 + 86_400_000,
	interval: 1,
	reviews: 1,
	lapses: 0,
	reviewedAt: t0,
	deleted: false,
};

describe("scope watermark regressions", () => {
	it("applies scope watermarks after progress so covered active rows cannot reappear", () => {
		const resetAt = t0 + 1_000;
		const local = reviewLocalCard({
			state: emptyState(),
			outbox: emptyOutbox(),
			key: cardKey,
			result: "recalled",
			now: new Date(t0),
		});
		const { next } = applyEngineResponse({
			latest: local,
			sent: { studies: {}, cards: {}, resets: {} },
			epochChanged: false,
			response: {
				seq: 10,
				epoch: "epoch-1",
				studies: [],
				progress: [remoteCard],
				resets: [{ prefix: "study001:c1:", resetAt }],
			},
		});
		expect(next.state.progress[cardKey]).toBeUndefined();
		expect(next.outbox.cards[cardKey]).toBeUndefined();
	});

	it("blocks never-seen offline cards on deleted/re-imported study via watermark", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({
			...a.current,
			incoming: [testStudy("study001")],
			now: t0,
		});
		await a.sync();

		const b = makeSyncClient(server);
		await b.sync();
		const neverSeenKey = "study001:c9:white:a2a4";
		b.current = reviewLocalCard({
			...b.current,
			key: neverSeenKey,
			result: "recalled",
			now: new Date(t0 + 10_000),
		});

		a.current = removeLocalStudy({ ...a.current, studyId: "study001", now: t0 + 20_000 });
		await a.sync();
		a.current = upsertLocalStudies({
			...a.current,
			incoming: [testStudy("study001")],
			now: t0 + 30_000,
		});
		await a.sync();

		const bResult = await b.sync();
		expect(b.current.state.progress[neverSeenKey]).toBeUndefined();
		expect(b.current.outbox.cards).toEqual({});
		expect(bResult.fetchIds).toEqual(["study001"]);

		const fresh = makeSyncClient(server);
		await fresh.sync();
		expect(fresh.current.state.progress[neverSeenKey]).toBeUndefined();
		expect(fresh.current.state.progress[cardKey]).toBeUndefined();
	});
});
