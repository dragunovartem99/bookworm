import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prepareUserStorage, resetUserStorageForTests } from "./legacy-storage-migration";
import { clearLichessAuth, getLichessAccessToken } from "./lichess-auth";
import { emptyState } from "./storage";
import { flushLocalPersistence } from "./storage-persistence";
import type { PersistedState } from "./types";
import {
	activeUserId,
	loadStateForUser,
	saveStateForUser,
	setLichessTokenOwner,
	switchUserContext,
} from "./user-storage";

const ss = new Map<string, string>();

beforeEach(async () => {
	resetUserStorageForTests();
	ss.clear();
	vi.stubGlobal("indexedDB", new IDBFactory());
	vi.stubGlobal("localStorage", memoryStorage());
	vi.stubGlobal("sessionStorage", {
		getItem: (k: string) => ss.get(k) ?? null,
		setItem: (k: string, v: string) => void ss.set(k, v),
		removeItem: (k: string) => void ss.delete(k),
	});
	await prepareUserStorage();
});

function memoryStorage(): Storage {
	const ls = new Map<string, string>();
	return {
		get length() {
			return ls.size;
		},
		key: (i: number) => [...ls.keys()][i] ?? null,
		getItem: (k: string) => ls.get(k) ?? null,
		setItem: (k: string, v: string) => void ls.set(k, String(v)),
		removeItem: (k: string) => void ls.delete(k),
		clear: () => ls.clear(),
	};
}

function withStudy(id: string): PersistedState {
	return {
		...emptyState(),
		studies: [
			{
				id,
				url: `https://lichess.org/study/${id}`,
				title: id,
				importedAt: "2026-01-01",
				chapters: [],
			},
		],
		activeStudyId: id,
	};
}

describe("per-user IndexedDB folders", () => {
	it("keeps Alice, Bob and guest studies separate and persists them across reloads", async () => {
		saveStateForUser(withStudy("guest-st"), null);
		let current = switchUserContext({
			nextUserId: "alice",
			currentState: loadStateForUser(null),
		});
		current = { ...current, studies: withStudy("alice-private").studies };
		current = switchUserContext({ nextUserId: "bob", currentState: current });
		current = { ...current, studies: withStudy("bob-study").studies };
		switchUserContext({ nextUserId: null, currentState: current });
		await flushLocalPersistence();

		resetUserStorageForTests();
		await prepareUserStorage();
		expect(activeUserId()).toBe(null);
		expect(loadStateForUser(null).studies.map((s) => s.id)).toEqual(["guest-st"]);
		expect(loadStateForUser("alice").studies.map((s) => s.id)).toEqual(["alice-private"]);
		expect(loadStateForUser("bob").studies.map((s) => s.id)).toEqual(["bob-study"]);
	});

	it("never returns a Lichess token owned by another user in the tab", () => {
		switchUserContext({ nextUserId: "alice", currentState: emptyState() });
		ss.set("bookworm.lichess-access-token", "alice-lip");
		setLichessTokenOwner("alice");
		expect(getLichessAccessToken()).toBe("alice-lip");

		switchUserContext({ nextUserId: "bob", currentState: emptyState() });
		expect(getLichessAccessToken()).toBe("");
		clearLichessAuth();
	});
});
