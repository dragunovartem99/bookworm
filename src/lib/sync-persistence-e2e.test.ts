import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCloudSession } from "../composables/useCloudSession";
import { prepareUserStorage, resetUserStorageForTests } from "./init-storage";
import { cardToRemote, putOutboxCard } from "./outbox";
import { emptyState } from "./storage";
import { flushLocalPersistence } from "./storage-persistence";
import { loadStoredSync } from "./sync-storage";
import { commitLocalEdit, loadOutboxForUser, setActiveUserId } from "./user-storage";

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("indexedDB", new IDBFactory());
	vi.stubGlobal("sessionStorage", {
		getItem: () => null,
		setItem: () => undefined,
		removeItem: () => undefined,
	});
});

async function seedRawRecord(storeName: string, key: string, value: unknown) {
	const { openLocalDatabase } = await import("./local-db");
	const db = await openLocalDatabase();
	await new Promise<void>((resolve, reject) => {
		const tx = db.transaction(storeName, "readwrite");
		if (storeName === "states") tx.objectStore(storeName).put(value);
		else tx.objectStore(storeName).put(value, key);
		tx.addEventListener("complete", () => resolve(), { once: true });
		tx.addEventListener("error", () => reject(tx.error), { once: true });
	});
	db.close();
}

const localCard = {
	due: "2027-01-01T00:00:00.000Z",
	interval: 1,
	reviews: 1,
	lapses: 0,
	lastReviewed: "2026-12-29T00:00:00.000Z",
};

describe("IndexedDB sync persistence", () => {
	it("persists state and outbox atomically and restores v3 session and cursor", async () => {
		await prepareUserStorage();
		setActiveUserId("alice");
		commitLocalEdit({
			userId: "alice",
			edit: ({ state, outbox }) => ({
				state: { ...state, progress: { "study001:c1:white:e2e4": localCard } },
				outbox: putOutboxCard({
					outbox,
					entry: cardToRemote({ cardKey: "study001:c1:white:e2e4", card: localCard }),
				}),
			}),
		});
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
		expect(loadOutboxForUser("alice").cards["study001:c1:white:e2e4"]?.value.reviews).toBe(1);
	});

	it("normalizes a bare outbox on boot and ignores legacy v2 mirror sync records", async () => {
		await prepareUserStorage();
		const card = {
			cardKey: "study001:c1:white:e2e4",
			dueAt: Date.parse("2027-01-01T00:00:00Z"),
			interval: 1,
			reviews: 1,
			lapses: 0,
			reviewedAt: Date.parse("2026-12-29T00:00:00Z"),
			deleted: false,
		};
		await seedRawRecord("states", "user:bob", {
			key: "user:bob",
			state: { ...emptyState(), progress: {} },
			outbox: { studies: {}, cards: { [card.cardKey]: card }, resets: { "study001:": 123 } },
		});
		await seedRawRecord("sync", "bob", {
			version: 2,
			user: { id: "bob", username: "Bob" },
			sessionToken: "old-mirror-token",
			sessionExpiresAt: Math.floor(Date.now() / 1000) + 3600,
			cursor: 9,
			syncedProgress: {},
			syncedStudies: {},
		});

		resetUserStorageForTests();
		await prepareUserStorage();
		expect(loadStoredSync("bob")).toBeNull();
		expect(loadOutboxForUser("bob").cards[card.cardKey]?.value.reviews).toBe(1);
		expect(loadOutboxForUser("bob").resets["study001:"]?.value.resetAt).toBe(123);
	});
});
