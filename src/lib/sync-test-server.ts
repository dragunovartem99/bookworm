import { SyncTestStore } from "./sync-test-store";
import type { SyncPush, SyncResponse } from "./sync-types";

export type TestSyncServer = ReturnType<typeof createSyncTestServer>;

export function createSyncTestServer() {
	const store = new SyncTestStore();
	const calls = { push: 0 };

	return {
		calls,
		get seq() {
			return store.seq;
		},
		get epoch() {
			return store.epoch;
		},
		resetDatabase() {
			store.resetDatabase();
		},
		push({ body }: { sessionToken: string; body: SyncPush }): Promise<SyncResponse> {
			calls.push++;
			return Promise.resolve(store.apply(body));
		},
	};
}
