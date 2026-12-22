import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	clearLichessAuth,
	finishLichessLogin,
	getLichessAccessToken,
	startLichessLogin,
} from "./lichess-auth";

const values = new Map<string, string>();
const location = {
	origin: "https://dragunovartem99.github.io",
	pathname: "/bookworm/",
	search: "",
	hash: "",
	assign: vi.fn<(url: string) => void>(),
};
const replaceState = vi.fn<(data: null, unused: string, url: string) => void>();

beforeEach(() => {
	values.clear();
	location.search = "";
	location.hash = "";
	location.assign.mockClear();
	replaceState.mockClear();

	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
		removeItem: (key: string) => values.delete(key),
	});
	vi.stubGlobal("window", { location });
	vi.stubGlobal("history", { replaceState });
	vi.stubGlobal("fetch", vi.fn<typeof fetch>());
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("Lichess OAuth", () => {
	it("starts PKCE login and restores the import after the callback", async () => {
		await startLichessLogin({ studyUrl: "abcd1234", showImport: true });

		const authorizationUrl = new URL(location.assign.mock.calls[0]![0] as string);
		const state = authorizationUrl.searchParams.get("state")!;

		expect(authorizationUrl.origin + authorizationUrl.pathname).toBe(
			"https://lichess.org/oauth"
		);
		expect(authorizationUrl.searchParams.get("response_type")).toBe("code");
		expect(authorizationUrl.searchParams.get("client_id")).toBe(
			"dragunovartem99.github.io/bookworm"
		);
		expect(authorizationUrl.searchParams.get("redirect_uri")).toBe(
			"https://dragunovartem99.github.io/bookworm/"
		);
		expect(authorizationUrl.searchParams.get("code_challenge_method")).toBe("S256");
		expect(authorizationUrl.searchParams.get("code_challenge")).not.toBe("");
		expect(authorizationUrl.searchParams.get("scope")).toBe("study:read");
		expect(state).not.toBe("");

		location.search = `?code=authorization-code&state=${state}`;
		vi.mocked(fetch).mockResolvedValue(
			new Response(JSON.stringify({ access_token: "access-token" }), { status: 200 })
		);

		await expect(finishLichessLogin()).resolves.toEqual({
			accessToken: "access-token",
			studyUrl: "abcd1234",
			showImport: true,
		});
		expect(getLichessAccessToken()).toBe("access-token");
		expect(replaceState).toHaveBeenCalledWith(null, "", "/bookworm/");

		const [url, request] = vi.mocked(fetch).mock.calls[0]!;
		const body = request?.body as URLSearchParams;

		expect(url).toBe("https://lichess.org/api/token");
		expect(request?.method).toBe("POST");
		expect(body.get("grant_type")).toBe("authorization_code");
		expect(body.get("code")).toBe("authorization-code");
		expect(body.get("code_verifier")).not.toBe("");
		expect(body.get("redirect_uri")).toBe("https://dragunovartem99.github.io/bookworm/");

		clearLichessAuth();
		expect(getLichessAccessToken()).toBe("");
	});

	it("rejects a callback with a different state", async () => {
		await startLichessLogin({ studyUrl: "", showImport: false });
		location.search = "?code=authorization-code&state=wrong-state";

		await expect(finishLichessLogin()).rejects.toThrow(
			"Lichess sign-in could not be verified. Please try again"
		);
		expect(fetch).not.toHaveBeenCalled();
		expect(getLichessAccessToken()).toBe("");
	});

	it("reports a cancelled login and removes OAuth parameters", async () => {
		await startLichessLogin({ studyUrl: "", showImport: false });
		location.search = "?error=access_denied&error_description=Cancelled&state=state";

		await expect(finishLichessLogin()).rejects.toThrow("Lichess sign-in was cancelled");
		expect(replaceState).toHaveBeenCalledWith(null, "", "/bookworm/");
	});

	it("does nothing without an OAuth callback", async () => {
		await expect(finishLichessLogin()).resolves.toBeNull();
		expect(fetch).not.toHaveBeenCalled();
	});
});
