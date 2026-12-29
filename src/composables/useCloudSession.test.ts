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
		const pending = [
			{
				studyId: "study001",
				title: "Sicilian",
				color: "white" as const,
				deleted: false,
				updatedAt: 50,
			},
		];
		cloud.persistMeta({ cursor: 77, epoch: "e1", pendingStudies: pending });
		cloud.signOut();

		expect(loadStoredSync("alice")?.sessionToken).toBe("");
		expect(loadStoredSync("alice")?.cursor).toBe(77);
		expect(loadStoredSync("alice")?.pendingStudies).toEqual(pending);

		cloud.adoptSession({
			token: "token-2",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		expect(cloud.cursor.value).toBe(77);
		expect(cloud.pendingStudies.value).toEqual(pending);
		expect(loadStoredSync("alice")?.sessionToken).toBe("token-2");
	});
});
