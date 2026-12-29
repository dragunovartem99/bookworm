import { beforeEach, describe, expect, it, vi } from "vitest";

import { getLichessAccessToken, clearLichessAuth } from "./lichess-auth";
import { emptyState } from "./storage";
import type { PersistedState } from "./types";
import {
	activeUserId,
	loadStateForUser,
	saveStateForUser,
	setLichessTokenOwner,
	switchUserContext,
} from "./user-storage";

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

describe("per-user local folders", () => {
	it("keeps Alice, Bob and guest studies completely separate without merging on switches", () => {
		saveStateForUser(withStudy("guest-st"), null);

		let current = switchUserContext({
			nextUserId: "alice",
			currentState: loadStateForUser(null),
		});
		expect(current.studies.map((s) => s.id)).toEqual([]);
		current = { ...current, studies: withStudy("alice-private").studies };

		current = switchUserContext({ nextUserId: "bob", currentState: current });
		expect(current.studies).toEqual([]);
		current = { ...current, studies: withStudy("bob-study").studies };

		current = switchUserContext({ nextUserId: null, currentState: current });
		expect(current.studies.map((s) => s.id)).toEqual(["guest-st"]);

		current = switchUserContext({ nextUserId: "alice", currentState: current });
		expect(current.studies.map((s) => s.id)).toEqual(["alice-private"]);

		current = switchUserContext({ nextUserId: "bob", currentState: current });
		expect(current.studies.map((s) => s.id)).toEqual(["bob-study"]);
		expect(activeUserId()).toBe("bob");
	});

	it("never returns a Lichess token owned by another user in the tab", () => {
		switchUserContext({ nextUserId: "alice", currentState: emptyState() });
		ss.set("bookworm.lichess-access-token", "alice-lip");
		setLichessTokenOwner("alice");
		expect(getLichessAccessToken()).toBe("alice-lip");

		switchUserContext({ nextUserId: "bob", currentState: emptyState() });
		expect(getLichessAccessToken()).toBe("");
		expect(ss.has("bookworm.lichess-access-token")).toBe(false);
		expect(ss.has("bookworm.lichess-token-owner")).toBe(false);

		clearLichessAuth();
	});
});
