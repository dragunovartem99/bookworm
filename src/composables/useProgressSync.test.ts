import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import type { EffectScope } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { reviewLocalCard } from "../lib/local-edits";
import * as syncApi from "../lib/sync-api";
import type { RemoteStudy, SyncResponse } from "../lib/sync-types";
import { commitLocalEdit, setActiveUserId } from "../lib/user-storage";
import { useProgressSync } from "./useProgressSync";

const onPersistMeta =
	vi.fn<(meta: { cursor: number; epoch?: string; pendingStudies: RemoteStudy[] }) => void>();
const onUnauthorized = vi.fn<() => void>();

describe("progress sync coordinator", () => {
	let scope: EffectScope | undefined;

	beforeEach(() => {
		vi.useFakeTimers();
		resetUserStorageForTests();
		setActiveUserId("alice");
	});

	afterEach(() => {
		scope?.stop();
		scope = undefined;
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("does not self-trigger idle syncs and syncs only edits in the active user folder", async () => {
		const push = vi.spyOn(syncApi, "pushServerSync").mockResolvedValue({
			seq: 1,
			epoch: "epoch-1",
			studies: [],
			progress: [],
			resets: [],
		} satisfies SyncResponse);

		scope = effectScope();
		const sync = scope.run(() =>
			useProgressSync({
				userId: ref("alice"),
				sessionToken: ref("token-1"),
				cursor: ref(0),
				epoch: ref("epoch-1"),
				pendingStudies: ref([]),
				accessToken: ref(""),
				activeStudyId: ref(""),
				selectedChapterId: ref(""),
				onPersistMeta,
				onUnauthorized,
			})
		)!;

		await sync.syncNow();
		expect(push).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(15_000);
		expect(push).toHaveBeenCalledTimes(1);
		expect(sync.status.value).toBe("synced");

		commitLocalEdit({
			edit: ({ state, outbox }) =>
				reviewLocalCard({
					state,
					outbox,
					key: "study001:c1:white:e2e4",
					result: "recalled",
				}),
		});
		await vi.advanceTimersByTimeAsync(1500);
		expect(push).toHaveBeenCalledTimes(2);
		expect(push.mock.calls[1]?.[0].body.progress).toHaveLength(1);

		commitLocalEdit({
			userId: "bob",
			edit: ({ state, outbox }) =>
				reviewLocalCard({
					state,
					outbox,
					key: "bobstudy:c1:white:e2e4",
					result: "recalled",
				}),
		});
		await vi.advanceTimersByTimeAsync(10_000);
		expect(push).toHaveBeenCalledTimes(2);
	});
});
