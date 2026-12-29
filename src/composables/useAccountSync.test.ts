import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import type { EffectScope } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import * as syncApi from "../lib/sync-api";
import { saveStoredSync } from "../lib/sync-storage";
import { setActiveUserId } from "../lib/user-storage";
import { useAccountSync } from "./useAccountSync";

describe("account authentication races", () => {
	let scope: EffectScope | undefined;

	beforeEach(() => {
		resetUserStorageForTests();
		vi.stubGlobal("sessionStorage", {
			getItem: () => null,
			setItem: () => undefined,
			removeItem: () => undefined,
		});
		vi.stubGlobal("window", new EventTarget());
		vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
		setActiveUserId("alice");
		saveStoredSync({
			version: 3,
			user: { id: "alice", username: "Alice" },
			sessionToken: "session-token",
			sessionExpiresAt: Math.floor(Date.now() / 1000) + 3600,
			cursor: 0,
		});
	});

	afterEach(() => {
		scope?.stop();
		scope = undefined;
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("ignores a Lichess token response that arrives after sign-out", async () => {
		let resolveToken!: (token: string) => void;
		vi.spyOn(syncApi, "fetchServerLichessToken").mockReturnValue(
			new Promise<string>((resolve) => {
				resolveToken = resolve;
			})
		);
		const createSession = vi.spyOn(syncApi, "createSessionWithLichess").mockResolvedValue({
			token: "new-session",
			expiresAt: Math.floor(Date.now() / 1000) + 3600,
			user: { id: "alice", username: "Alice" },
		});
		vi.spyOn(syncApi, "pushServerSync").mockResolvedValue({
			seq: 0,
			epoch: "epoch-1",
			studies: [],
			progress: [],
			resets: [],
		});
		const accessToken = ref("");
		scope = effectScope();
		const account = scope.run(() =>
			useAccountSync({
				activeStudyId: ref(""),
				selectedChapterId: ref(""),
				lichessAccessToken: accessToken,
				connectLichess: () => Promise.resolve(),
				switchLocalUser: setActiveUserId,
			})
		)!;

		account.signOut();
		resolveToken("late-lichess-token");
		await nextTick();
		await nextTick();

		expect(accessToken.value).toBe("");
		expect(account.signedIn.value).toBe(false);
		expect(createSession).not.toHaveBeenCalled();
	});
});
