import { emptyOutbox } from "./outbox";
import type { Outbox } from "./outbox";
import { emptyState } from "./storage";
import { runSyncEngine } from "./sync-engine";
import type { PushFn } from "./sync-engine";
import type { TestSyncServer } from "./sync-test-server";
import type { SyncPush } from "./sync-types";
import type { PersistedState, Study } from "./types";

export const ISO = "2026-12-29T10:00:00.000Z";
export const cardKey = "study001:c1:white:e2e4";

export const testStudy = (id: string, title = "Sicilian"): Study => ({
	id,
	url: `https://lichess.org/study/${id}`,
	title,
	importedAt: ISO,
	updatedAt: ISO,
	chapters: [],
});

export function makeSyncClient(
	server: TestSyncServer,
	state: PersistedState = emptyState(),
	wrapPush?: (next: PushFn) => PushFn
) {
	let current = { state, outbox: emptyOutbox() as Outbox };
	let cursor = 0;
	let epoch: string | undefined;
	const sentBodies: SyncPush[] = [];
	const basePush: PushFn = async ({ body }) => {
		sentBodies.push(body);
		return server.push({ sessionToken: "tok", body });
	};
	const push = wrapPush ? wrapPush(basePush) : basePush;

	return {
		get current() {
			return current;
		},
		set current(next) {
			current = next;
		},
		sentBodies,
		sync: async () => {
			const result = await runSyncEngine({
				sessionToken: "tok",
				cursor,
				...(epoch ? { epoch } : {}),
				getCurrent: () => current,
				applyRound: (next) => {
					current = next;
				},
				push,
			});
			cursor = result.cursor;
			epoch = result.epoch;
			return result;
		},
	};
}

export type TestClient = ReturnType<typeof makeSyncClient>;
export type SnapshotShape = { state: PersistedState; outbox: Outbox };
