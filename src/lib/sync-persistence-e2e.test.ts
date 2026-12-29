import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";

import { useCloudSession } from "../composables/useCloudSession";
import { prepareUserStorage, resetUserStorageForTests } from "./legacy-storage-migration";
import { flushLocalPersistence } from "./storage-persistence";
import { loadStoredSync } from "./sync-storage";

beforeEach(() => {
	resetUserStorageForTests();
	const ls = new Map<string, string>();
	vi.stubGlobal("indexedDB", new IDBFactory());
	vi.stubGlobal("localStorage", {
		getItem: (k: string) => ls.get(k) ?? null,
		setItem: (k: string, v: string) => void ls.set(k, v),
		removeItem: (k: string) => void ls.delete(k),
	});
	vi.stubGlobal("sessionStorage", {
		getItem: () => null,
		setItem: () => undefined,
		removeItem: () => undefined,
	});
});

describe("IndexedDB sync mirror persistence", () => {
	it("persists a reactive cloud session and restores its token and cursor after reload", async () => {
		await prepareUserStorage();
		const cloud = useCloudSession();
		cloud.adoptSession({
			token: "sess-secret-token",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: reactive({ id: "u1", username: "U1" }),
		});
		cloud.updateMirror({
			cursor: 12,
			syncedProgress: {},
			syncedStudies: {
				study001: { title: "S", color: "white", chapterId: "", updatedAt: 5 },
			},
			syncedStats: { totalPoints: 20, streakDays: 1, lastDay: "2026-12-29", updatedAt: 10 },
		});
		await flushLocalPersistence();
		resetUserStorageForTests();
		await prepareUserStorage();

		const restored = loadStoredSync("u1");
		expect(restored?.sessionToken).toBe("sess-secret-token");
		expect(restored?.cursor).toBe(12);
		expect(restored?.syncedStats?.totalPoints).toBe(20);
	});
});
