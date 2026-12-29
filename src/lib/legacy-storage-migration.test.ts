import { beforeEach, describe, expect, it, vi } from "vitest";

import { prepareUserStorage } from "./legacy-storage-migration";
import { emptyState } from "./storage";
import { loadStoredSync, saveStoredSync } from "./sync-storage";
import type { StoredSync } from "./sync-types";
import { activeUserId, loadStateForUser } from "./user-storage";

const ls = new Map<string, string>();
const ss = new Map<string, string>();

beforeEach(() => {
	ls.clear();
	ss.clear();
	vi.stubGlobal("localStorage", {
		getItem: (k: string) => ls.get(k) ?? null,
		setItem: (k: string, v: string) => void ls.set(k, v),
		removeItem: (k: string) => void ls.delete(k),
	});
	vi.stubGlobal("sessionStorage", {
		getItem: (k: string) => ss.get(k) ?? null,
		setItem: (k: string, v: string) => void ss.set(k, v),
		removeItem: (k: string) => void ss.delete(k),
	});
});

function legacySync(userId: string, sessionToken: string): StoredSync {
	return {
		version: 1,
		user: { id: userId, username: userId },
		sessionToken,
		sessionExpiresAt: sessionToken ? Math.floor(Date.now() / 1000) + 3600 : 0,
		cursor: 42,
		syncedProgress: {},
		syncedStudies: {},
	};
}

describe("prepareUserStorage", () => {
	it("moves an active legacy session into its own folder and leaves guest clean", () => {
		const state = { ...emptyState(), studies: [{ id: "priv1111" } as never] };
		ls.set("bookworm:state:v1", JSON.stringify(state));
		ls.set("bookworm:sync:v1", JSON.stringify(legacySync("alice", "live-token")));
		ss.set("bookworm.lichess-access-token", "alice-lip");

		prepareUserStorage();

		expect(activeUserId()).toBe("alice");
		expect(loadStateForUser("alice").studies[0]?.id).toBe("priv1111");
		expect(loadStateForUser(null).studies).toEqual([]);
		expect(loadStoredSync("alice")?.cursor).toBe(42);
		expect(ls.has("bookworm:sync:v1")).toBe(false);
		expect(ss.get("bookworm.lichess-token-owner")).toBe("alice");
	});

	it("falls back to guest and wipes unowned token when stored session is gone", () => {
		ls.set("bookworm:state:user:alice", JSON.stringify({ ...emptyState() }));
		saveStoredSync(legacySync("alice", ""));
		localStorage.setItem("bookworm:active-user", "alice");
		ss.set("bookworm.lichess-access-token", "stale");

		// Legacy flag already set so migration does not run again.
		ls.set("bookworm:user-storage-migrated:v1", "1");
		prepareUserStorage();

		expect(activeUserId()).toBe(null);
		expect(ss.has("bookworm.lichess-access-token")).toBe(false);
	});
});
