import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prepareUserStorage, resetUserStorageForTests } from "./init-storage";
import { openLocalDatabase } from "./local-db";
import { emptyState } from "./storage";
import { flushLocalPersistence } from "./storage-persistence";
import { loadStateForUser, saveStateForUser } from "./user-storage";

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("indexedDB", new IDBFactory());
	vi.stubGlobal("sessionStorage", {
		getItem: () => null,
		setItem: () => undefined,
		removeItem: () => undefined,
	});
});

describe("initStorage corrupted record protection", () => {
	it("backs up unreadable IDB state and never overwrites it with an empty state", async () => {
		await prepareUserStorage();
		const db = await openLocalDatabase();
		const broken = { version: 999, corrupted: true };
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction("states", "readwrite");
			tx.objectStore("states").put({ key: "user:broken", state: broken });
			tx.addEventListener("complete", () => resolve(), { once: true });
			tx.addEventListener("error", () => reject(tx.error), { once: true });
		});
		db.close();
		resetUserStorageForTests();

		await prepareUserStorage();
		saveStateForUser(
			{ ...emptyState(), studies: [{ id: "new", title: "New" } as never] },
			"broken"
		);
		await flushLocalPersistence();

		const verifyDb = await openLocalDatabase();
		const stored = await new Promise<{ state: unknown } | undefined>((resolve, reject) => {
			const req = verifyDb.transaction("states").objectStore("states").get("user:broken");
			req.addEventListener("success", () => resolve(req.result), { once: true });
			req.addEventListener("error", () => reject(req.error), { once: true });
		});
		verifyDb.close();
		expect(stored?.state).toEqual(broken);
		expect(loadStateForUser("broken").studies).toHaveLength(1);
	});
});
