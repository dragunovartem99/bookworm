import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCloudSession } from "../composables/useCloudSession";
import { prepareUserStorage, resetUserStorageForTests } from "./init-storage";
import { cardToRemote } from "./outbox";
import { emptyState } from "./storage";
import { flushLocalPersistence } from "./storage-persistence";
import { loadStoredSync } from "./sync-storage";
import { loadOutboxForUser, saveStateForUser, setActiveUserId } from "./user-storage";

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("indexedDB", new IDBFactory());
	vi.stubGlobal("sessionStorage", {
		getItem: () => null,
		setItem: () => undefined,
		removeItem: () => undefined,
	});
});

describe("IndexedDB sync persistence and migration", () => {
	it("persists outbox with state and restores v3 session and cursor after reload", async () => {
		await prepareUserStorage();
		setActiveUserId("alice");
		const card = {
			due: "2027-01-01T00:00:00.000Z",
			interval: 1,
			reviews: 1,
			lapses: 0,
			lastReviewed: "2026-12-29T00:00:00.000Z",
		};
		saveStateForUser(
			{ ...emptyState(), progress: { "study001:c1:white:e2e4": card } },
			"alice"
		);
		const cloud = useCloudSession();
		cloud.adoptSession({
			token: "sess-secret-token",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		cloud.persistMeta({ cursor: 12, epoch: "e1", pendingStudyIds: [] });
		await flushLocalPersistence();

		resetUserStorageForTests();
		await prepareUserStorage();
		expect(loadStoredSync("alice")?.sessionToken).toBe("sess-secret-token");
		expect(loadStoredSync("alice")?.cursor).toBe(12);
		expect(loadOutboxForUser("alice").cards).toEqual({});
	});

	it("upgrades a legacy v2 mirror record in IDB into v3 sync + outbox on boot", async () => {
		await prepareUserStorage();
		const rawSync = {
			version: 2,
			user: { id: "bob", username: "Bob" },
			sessionToken: "bob-token",
			sessionExpiresAt: Math.floor(Date.now() / 1000) + 3600,
			cursor: 9,
			syncedProgress: {},
			syncedStudies: {},
		};
		const card = {
			due: "2027-01-01T00:00:00.000Z",
			interval: 1,
			reviews: 1,
			lapses: 0,
			lastReviewed: "2026-12-29T00:00:00.000Z",
		};
		saveStateForUser({ ...emptyState(), progress: { "study001:c1:white:e2e4": card } }, "bob");
		await flushLocalPersistence();

		const { openLocalDatabase } = await import("./local-db");
		const db = await openLocalDatabase();
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction("sync", "readwrite");
			tx.objectStore("sync").put(rawSync, "bob");
			tx.addEventListener("complete", () => resolve(), { once: true });
			tx.addEventListener("error", () => reject(tx.error), { once: true });
		});
		db.close();

		resetUserStorageForTests();
		await prepareUserStorage();
		expect(loadStoredSync("bob")?.version).toBe(3);
		expect(loadStoredSync("bob")?.cursor).toBe(9);
		expect(loadOutboxForUser("bob").cards["study001:c1:white:e2e4"]?.reviews).toBe(1);
		expect(cardToRemote("study001:c1:white:e2e4", card).deleted).toBe(false);
	});
});
