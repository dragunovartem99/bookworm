import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { reviewLocalCard } from "../lib/local-edits";
import * as syncApi from "../lib/sync-api";
import type { RemoteStudy, SyncResponse } from "../lib/sync-types";
import {
	commitLocalEdit,
	loadOutboxForUser,
	loadStateForUser,
	setActiveUserId,
} from "../lib/user-storage";
import { runProgressSyncRound } from "./useSyncRound";

const onPersistMeta =
	vi.fn<(meta: { cursor: number; epoch?: string; pendingStudies: RemoteStudy[] }) => void>();
const onUnauthorized = vi.fn<() => void>();

describe("sync round cancellation across accounts", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		resetUserStorageForTests();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("ignores a response that arrives after switching from Alice to Bob", async () => {
		let resolvePush!: (response: SyncResponse) => void;
		const deferred = new Promise<SyncResponse>((resolve) => {
			resolvePush = resolve;
		});
		vi.spyOn(syncApi, "pushServerSync").mockReturnValue(deferred);

		setActiveUserId("alice");
		const userId = ref<string | null>("alice");
		const sessionToken = ref("alice-token");
		const running = runProgressSyncRound({
			userId,
			sessionToken,
			cursor: ref(0),
			epoch: ref("epoch-1"),
			pendingStudies: ref([]),
			accessToken: ref(""),
			activeStudyId: ref(""),
			selectedChapterId: ref(""),
			onPersistMeta,
			onUnauthorized,
		});

		await vi.advanceTimersByTimeAsync(0);
		setActiveUserId("bob");
		userId.value = "bob";
		sessionToken.value = "bob-token";
		commitLocalEdit({
			edit: ({ state, outbox }) =>
				reviewLocalCard({
					state,
					outbox,
					key: "bobstudy:c1:white:e2e4",
					result: "recalled",
					now: new Date("2026-12-30T12:00:00Z"),
				}),
		});

		resolvePush({
			seq: 5,
			epoch: "epoch-1",
			studies: [],
			progress: [
				{
					cardKey: "alicek:c1:white:e2e4",
					dueAt: 1,
					interval: 1,
					reviews: 1,
					lapses: 0,
					reviewedAt: 100,
					deleted: false,
				},
			],
			resets: [],
		});
		const result = await running;

		expect(result.ok).toBe(false);
		expect(loadStateForUser("bob").progress["alicek:c1:white:e2e4"]).toBeUndefined();
		expect(loadStateForUser("bob").progress["bobstudy:c1:white:e2e4"]).toBeDefined();
		expect(loadStateForUser("alice").progress["alicek:c1:white:e2e4"]).toBeUndefined();
		expect(Object.keys(loadOutboxForUser("bob").cards)).toEqual(["bobstudy:c1:white:e2e4"]);
	});
});
