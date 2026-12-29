import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetUserStorageForTests } from "../lib/init-storage";
import { loadStoredSync } from "../lib/sync-storage";
import { useCloudSession } from "./useCloudSession";

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("sessionStorage", {
		getItem: () => null,
		setItem: () => undefined,
		removeItem: () => undefined,
	});
});

describe("useCloudSession", () => {
	it("persists cursor, epoch and pending downloads across sign-out and restores them on sign-in", () => {
		const cloud = useCloudSession();
		cloud.adoptSession({
			token: "token-1",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		cloud.persistMeta({ cursor: 77, epoch: "e1", pendingStudyIds: ["study001"] });
		cloud.signOut();

		expect(loadStoredSync("alice")?.sessionToken).toBe("");
		expect(loadStoredSync("alice")?.cursor).toBe(77);
		expect(loadStoredSync("alice")?.pendingStudyIds).toEqual(["study001"]);

		cloud.adoptSession({
			token: "token-2",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		expect(cloud.cursor.value).toBe(77);
		expect(cloud.pendingStudyIds.value).toEqual(["study001"]);
		expect(loadStoredSync("alice")?.sessionToken).toBe("token-2");
	});
});
