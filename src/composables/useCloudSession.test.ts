import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetUserStorageForTests } from "../lib/legacy-storage-migration";
import { loadStoredSync } from "../lib/sync-storage";
import { useCloudSession } from "./useCloudSession";

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("localStorage", {
		getItem: () => null,
		setItem: () => undefined,
		removeItem: () => undefined,
	});
});

describe("useCloudSession mirror lifecycle", () => {
	it("keeps cursor, mirror and stats across sign-out and restores them on sign-in", () => {
		const cloud = useCloudSession();
		cloud.adoptSession({
			token: "token-1",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		cloud.updateMirror({
			cursor: 77,
			syncedProgress: {},
			syncedStudies: {
				study001: { title: "S", color: "white", chapterId: "", updatedAt: 10 },
			},
			syncedStats: { totalPoints: 30, streakDays: 2, lastDay: "2026-12-29", updatedAt: 1234 },
		});

		cloud.signOut();
		const persisted = loadStoredSync("alice");
		expect(persisted?.sessionToken).toBe("");
		expect(persisted?.cursor).toBe(77);
		expect(persisted?.syncedStats?.totalPoints).toBe(30);

		cloud.adoptSession({
			token: "token-2",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		expect(cloud.mirror.value.cursor).toBe(77);
		expect(cloud.mirror.value.syncedStats?.totalPoints).toBe(30);
		expect(cloud.mirror.value.syncedStudies.study001?.title).toBe("S");
		expect(loadStoredSync("alice")?.sessionToken).toBe("token-2");
	});
});
