import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import type { SyncUser } from "../lib/sync-types";
import type { Study } from "../lib/types";
import { activeUserId, commitSyncState, loadStateForUser } from "../lib/user-storage";
import { useAccountLibrary } from "./useAccountLibrary";
import type { useAccountSync } from "./useAccountSync";

const { useAccountSyncMock } = vi.hoisted(() => ({
	useAccountSyncMock: vi.fn<typeof useAccountSync>(),
}));
vi.mock("./useAccountSync", () => ({ useAccountSync: useAccountSyncMock }));

type AccountOptions = Parameters<typeof useAccountSync>[0];

const guestStudy: Study = {
	id: "guest-study",
	url: "https://lichess.org/study/guest-study",
	title: "Guest study",
	importedAt: "2026-01-01T00:00:00.000Z",
	chapters: [],
};

beforeEach(() => {
	resetUserStorageForTests();
	commitSyncState(null, {
		state: { ...emptyState(), studies: [guestStudy], activeStudyId: guestStudy.id },
		outbox: emptyOutbox(),
	});
});

afterEach(() => {
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

describe("account library switching", () => {
	it("merges a confirmed guest library before activating the account", () => {
		let switchLocalUser!: AccountOptions["switchLocalUser"];
		useAccountSyncMock.mockImplementation((options: AccountOptions) => {
			switchLocalUser = options.switchLocalUser;
			return {
				accountUser: ref<SyncUser | null>(null),
				signedIn: computed(() => false),
				syncStatus: ref("synced" as const),
				lastSyncedAt: ref(0),
				accountError: computed(() => ""),
				signIn: vi.fn<() => Promise<void>>(() => Promise.resolve()),
				signOut: vi.fn<() => void>(),
				syncNow: vi.fn<() => Promise<void>>(() => Promise.resolve()),
			};
		});
		vi.stubGlobal("window", { confirm: vi.fn<() => boolean>(() => true) });
		const reconcileSelection = vi.fn<() => void>();
		useAccountLibrary({
			reconcileSelection,
			lichessAccessToken: ref(""),
			connectLichess: () => Promise.resolve(),
			disconnectLichess: () => {},
		});

		switchLocalUser("alice");

		expect(activeUserId()).toBe("alice");
		expect(loadStateForUser("alice").studies.map((study) => study.id)).toEqual(["guest-study"]);
		expect(loadStateForUser(null).studies).toEqual([]);
		expect(reconcileSelection).toHaveBeenCalledOnce();
	});
});
