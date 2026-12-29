import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prepareUserStorage, resetUserStorageForTests } from "./legacy-storage-migration";
import { openLocalDatabase, readBackups } from "./local-db";
import { emptyState } from "./storage";
import { flushLocalPersistence } from "./storage-persistence";
import { saveStoredSync } from "./sync-storage";
import { activeUserId, loadStateForUser, saveStateForUser, setActiveUserId } from "./user-storage";

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("indexedDB", new IDBFactory());
	const ls = new Map<string, string>();
	vi.stubGlobal("localStorage", {
		get length() {
			return ls.size;
		},
		key: (i: number) => [...ls.keys()][i] ?? null,
		getItem: (k: string) => ls.get(k) ?? null,
		setItem: (k: string, v: string) => void ls.set(k, String(v)),
		removeItem: (k: string) => void ls.delete(k),
	});
	const ss = new Map<string, string>();
	vi.stubGlobal("sessionStorage", {
		get length() {
			return ss.size;
		},
		key: (i: number) => [...ss.keys()][i] ?? null,
		getItem: (k: string) => ss.get(k) ?? null,
		setItem: (k: string, v: string) => void ss.set(k, String(v)),
		removeItem: (k: string) => void ss.delete(k),
		clear: () => ss.clear(),
	});
});

function future() {
	return Math.floor(Date.now() / 1000) + 3600;
}

describe("prepareUserStorage and IndexedDB migration", () => {
	it("moves a live legacy session and its library into the user's IDB folder and cleans localStorage", async () => {
		const state = { ...emptyState(), studies: [{ id: "priv1111" } as never] };
		localStorage.setItem("bookworm:state:v1", JSON.stringify(state));
		localStorage.setItem(
			"bookworm:sync:v1",
			JSON.stringify({
				version: 1,
				user: { id: "alice", username: "Alice" },
				sessionToken: "live-token",
				sessionExpiresAt: future(),
				cursor: 42,
				syncedProgress: {},
				syncedStudies: {},
			})
		);
		sessionStorage.setItem("bookworm.lichess-access-token", "alice-lip");

		await prepareUserStorage();

		expect(activeUserId()).toBe("alice");
		expect(loadStateForUser("alice").studies[0]?.id).toBe("priv1111");
		expect(loadStateForUser(null).studies).toEqual([]);
		expect(localStorage.getItem("bookworm:sync:v1")).toBeNull();
		expect(localStorage.getItem("bookworm:state:v1")).toBeNull();
		expect(sessionStorage.getItem("bookworm.lichess-token-owner")).toBe("alice");
	});

	it("quarantines unreadable or newer-version states instead of overwriting them with empty state", async () => {
		localStorage.setItem("bookworm:state:user:alice", "{broken json");
		localStorage.setItem("bookworm:state:v1", JSON.stringify({ ...emptyState(), version: 99 }));
		await prepareUserStorage();

		const db = await openLocalDatabase();
		const backups = await readBackups(db);
		db.close();
		expect(backups.map((b) => b.raw)).toContain("{broken json");
		expect(backups.some((b) => JSON.parse(b.raw).version === 99)).toBe(true);
		expect(loadStateForUser("alice").studies).toEqual([]);

		// A subsequent save does not touch the quarantine backup.
		saveStateForUser({ ...emptyState(), progress: {} }, "alice");
		await flushLocalPersistence();
		const db2 = await openLocalDatabase();
		expect((await readBackups(db2)).length).toBe(backups.length);
		db2.close();
	});

	it("drops an expired active session back to guest", async () => {
		saveStateForUser({ ...emptyState() }, "alice");
		saveStoredSync({
			version: 2,
			user: { id: "alice", username: "alice" },
			sessionToken: "",
			sessionExpiresAt: 1,
			cursor: 5,
			syncedProgress: {},
			syncedStudies: {},
		});
		setActiveUserId("alice");
		await flushLocalPersistence();
		resetUserStorageForTests();
		await prepareUserStorage();
		expect(activeUserId()).toBe(null);
	});
});
