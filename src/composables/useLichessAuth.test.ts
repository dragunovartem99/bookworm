import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import type { EffectScope } from "vue";

import * as authLib from "../lib/lichess-auth";
import { useLichessAuth } from "./useLichessAuth";

let scope: EffectScope | undefined;

function setup() {
	const options = { studyUrl: ref(""), showImport: ref(false), error: ref("") };
	scope = effectScope();
	const auth = scope.run(() => useLichessAuth(options))!;
	return { auth, options };
}

beforeEach(() => {
	vi.spyOn(authLib, "getLichessAccessToken").mockReturnValue("");
	vi.spyOn(authLib, "clearLichessAuth").mockImplementation(() => {});
	vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { search: "" } }));
	vi.stubGlobal("document", new EventTarget());
});

afterEach(() => {
	scope?.stop();
	scope = undefined;
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("Lichess auth lifecycle", () => {
	it("restores OAuth state and handles connect failure and disconnect", async () => {
		vi.spyOn(authLib, "finishLichessLogin").mockResolvedValue({
			accessToken: "token",
			studyUrl: "https://lichess.org/study/study001",
			showImport: true,
		});
		vi.spyOn(authLib, "startLichessLogin").mockRejectedValue(new Error("start failed"));
		const { auth, options } = setup();

		await vi.waitFor(() => expect(auth.lichessAccessToken.value).toBe("token"));
		expect(options.studyUrl.value).toContain("study001");
		expect(options.showImport.value).toBe(true);
		expect(auth.isConnectingLichess.value).toBe(false);

		await auth.connectLichess();
		expect(options.error.value).toBe("start failed");
		expect(auth.isConnectingLichess.value).toBe(false);

		auth.disconnectLichess();
		expect(auth.lichessAccessToken.value).toBe("");
		expect(options.error.value).toBe("");
		expect(authLib.clearLichessAuth).toHaveBeenCalledOnce();
	});

	it("surfaces OAuth callback failures", async () => {
		vi.spyOn(authLib, "finishLichessLogin").mockRejectedValue(new Error("callback failed"));
		const { auth, options } = setup();

		await vi.waitFor(() => expect(options.error.value).toBe("callback failed"));
		expect(auth.isConnectingLichess.value).toBe(false);
	});

	it("clears stale connecting state on pageshow without OAuth parameters", async () => {
		vi.useFakeTimers();
		vi.spyOn(authLib, "finishLichessLogin").mockResolvedValue(null);
		vi.spyOn(authLib, "startLichessLogin").mockReturnValue(new Promise(() => {}));
		const { auth } = setup();
		await vi.waitFor(() => expect(auth.isConnectingLichess.value).toBe(false));

		void auth.connectLichess();
		expect(auth.isConnectingLichess.value).toBe(true);
		await vi.advanceTimersByTimeAsync(4_000);
		window.dispatchEvent(new Event("pageshow"));

		expect(auth.isConnectingLichess.value).toBe(false);
	});
});
