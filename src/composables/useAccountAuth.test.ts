import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import type { EffectScope } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import * as syncApi from "../lib/sync-api";
import type { AuthSession } from "../lib/sync-types";
import { useAccountAuth } from "./useAccountAuth";
import { useCloudSession } from "./useCloudSession";

const session: AuthSession = {
	token: "session-token",
	expiresAt: Math.floor(Date.now() / 1000) + 3600,
	user: { id: "alice", username: "Alice" },
};
let scope: EffectScope | undefined;

function setup(token = "lichess-token") {
	const cloud = useCloudSession();
	const options = {
		cloud,
		lichessAccessToken: ref(token),
		connectLichess: vi.fn<() => Promise<void>>(() => Promise.resolve()),
		switchLocalUser: vi.fn<(userId: string | null) => void>(),
		syncNow: vi.fn<() => Promise<void>>(() => Promise.resolve()),
	};
	scope = effectScope();
	const auth = scope.run(() => useAccountAuth(options))!;
	return { auth, cloud, options };
}

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("sessionStorage", {
		getItem: () => null,
		setItem: () => {},
		removeItem: () => {},
	});
});

afterEach(() => {
	scope?.stop();
	scope = undefined;
	resetUserStorageForTests();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("account authentication", () => {
	it("exchanges a Lichess token and activates the cloud session", async () => {
		vi.spyOn(syncApi, "createSessionWithLichess").mockResolvedValue(session);
		const { auth, cloud, options } = setup();

		await auth.signIn();

		expect(options.switchLocalUser).toHaveBeenCalledWith("alice");
		expect(cloud.sessionToken.value).toBe(session.token);
		expect(cloud.signedIn.value).toBe(true);
		expect(options.syncNow).toHaveBeenCalledOnce();
	});

	it("ignores an exchange that finishes after sign-out", async () => {
		let resolve!: (value: AuthSession) => void;
		vi.spyOn(syncApi, "createSessionWithLichess").mockReturnValue(
			new Promise((done) => {
				resolve = done;
			})
		);
		const { auth, cloud, options } = setup();
		const signingIn = auth.signIn();

		auth.signOut();
		resolve(session);
		await signingIn;

		expect(cloud.signedIn.value).toBe(false);
		expect(options.switchLocalUser).toHaveBeenCalledExactlyOnceWith(null);
		expect(options.syncNow).not.toHaveBeenCalled();
	});

	it("surfaces token exchange failures", async () => {
		vi.spyOn(syncApi, "createSessionWithLichess").mockRejectedValue(
			new Error("exchange failed")
		);
		const { auth } = setup();

		await auth.signIn();
		expect(auth.accountError.value).toBe("exchange failed");
	});

	it("restores a server-held Lichess token for an existing session", async () => {
		vi.spyOn(syncApi, "fetchServerLichessToken").mockResolvedValue("server-token");
		const { auth, cloud, options } = setup("");

		cloud.adoptSession(session);
		options.lichessAccessToken.value = "";
		await auth.restoreCloudAccess();

		expect(options.lichessAccessToken.value).toBe("server-token");
		expect(options.syncNow).toHaveBeenCalledOnce();
	});
});
