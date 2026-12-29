import { describe, expect, it } from "vitest";

import { emptyOutbox, putOutboxCard, putOutboxStudy } from "./outbox";
import { emptyState } from "./storage";
import { upsertLocalStudies } from "./study-edits";
import { studyUpdatedMs } from "./study-updates";
import { applyServerProgress } from "./sync-progress-merge";
import { applyServerStudies } from "./sync-study-merge";
import { cardKey, makeSyncClient, testStudy } from "./sync-test-client";
import { createSyncTestServer } from "./sync-test-server";
import type { RemoteCard, RemoteStudy } from "./sync-types";

const t0 = Date.parse("2026-12-29T09:00:00Z");
const remoteCard: RemoteCard = {
	cardKey,
	dueAt: t0 + 86_400_000,
	interval: 1,
	reviews: 1,
	lapses: 0,
	reviewedAt: t0,
	deleted: false,
};

describe("outbox and study LWW regressions", () => {
	it("never drops unsent pending outbox entries on equal-timestamp server rows", () => {
		const study = testStudy("study001");
		const base = { state: { ...emptyState(), studies: [study] }, outbox: emptyOutbox() };
		const withPendingCard = putOutboxCard({ outbox: base.outbox, entry: remoteCard });
		const afterCards = applyServerProgress({
			progress: base.state.progress,
			outbox: withPendingCard,
			serverCards: [{ ...remoteCard, interval: 9 }],
		});
		expect(afterCards.outbox.cards[cardKey]).toBeDefined();

		const remoteStudy: RemoteStudy = {
			studyId: "study001",
			title: "Other device tie",
			color: "black",
			deleted: false,
			updatedAt: t0,
		};
		const withPendingStudy = putOutboxStudy({
			outbox: afterCards.outbox,
			entry: { ...remoteStudy, title: "Local unsent", updatedAt: t0 },
		});
		const afterStudies = applyServerStudies({
			studies: base.state.studies,
			progress: afterCards.progress,
			outbox: withPendingStudy,
			serverStudies: [remoteStudy],
		});
		expect(afterStudies.outbox.studies.study001?.value.title).toBe("Local unsent");
	});

	it("only queues study LWW updates when title or color actually change", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({
			...a.current,
			incoming: [testStudy("study001")],
			now: t0,
		});
		await a.sync();
		expect(a.current.outbox.studies.study001).toBeUndefined();
		const initialUpdated = a.current.state.studies[0]?.updatedAt;

		const pgnOnly = upsertLocalStudies({
			...a.current,
			incoming: [
				{
					...testStudy("study001"),
					title: "Sicilian",
					chapters: [
						{
							id: "c1",
							title: "One",
							fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
							moves: [],
						},
					],
				},
			],
			now: t0 + 120_000,
		});
		expect(pgnOnly.outbox.studies.study001).toBeUndefined();
		expect(pgnOnly.state.studies[0]?.updatedAt).toBe(initialUpdated);

		const renamed = upsertLocalStudies({
			...pgnOnly,
			incoming: [testStudy("study001", "Dragon")],
			now: t0 + 240_000,
		});
		expect(renamed.outbox.studies.study001?.value.title).toBe("Dragon");
		expect(studyUpdatedMs(renamed.state.studies[0]!)).toBe(t0 + 240_000);
	});
});
