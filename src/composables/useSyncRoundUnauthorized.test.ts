import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import * as syncApi from "../lib/sync-api";
import type { RemoteStudy } from "../lib/sync-types";
import { setActiveUserId } from "../lib/user-storage";
import { runProgressSyncRound } from "./useSyncRound";

beforeEach(() => {
	resetUserStorageForTests();
	setActiveUserId("alice");
});

afterEach(() => vi.restoreAllMocks());

describe("sync round authorization", () => {
	it("invalidates the cloud session on an unauthorized response", async () => {
		vi.spyOn(syncApi, "pushServerSync").mockRejectedValue(
			new syncApi.SyncApiError({ status: 401, message: "expired" })
		);
		const onUnauthorized = vi.fn<() => void>();
		const onPersistMeta =
			vi.fn<
				(meta: { cursor: number; epoch?: string; pendingStudies: RemoteStudy[] }) => void
			>();

		const result = await runProgressSyncRound({
			userId: ref("alice"),
			sessionToken: ref("alice-token"),
			cursor: ref(0),
			epoch: ref("epoch-1"),
			pendingStudies: ref([]),
			accessToken: ref(""),
			reconcileSelection: () => {},
			onPersistMeta,
			onUnauthorized,
		});

		expect(result).toMatchObject({ ok: false, error: "expired" });
		expect(onUnauthorized).toHaveBeenCalledOnce();
	});
});
