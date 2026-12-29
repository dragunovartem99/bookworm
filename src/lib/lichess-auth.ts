import { i18n } from "../i18n";
import { exchangeLichessCode } from "./lichess-token";
import { clearOAuthCallbackParameters, oauthCodeChallenge, randomOAuthValue } from "./oauth";
import { LICHESS_TOKEN_OWNER_KEY, activeUserId } from "./user-storage";

const AUTHORIZATION_URL = "https://lichess.org/oauth";
const CLIENT_ID = "dragunovartem99.github.io/bookworm";
const PENDING_LOGIN_KEY = "bookworm.lichess-oauth-pending";
const ACCESS_TOKEN_KEY = "bookworm.lichess-access-token";

type PendingLogin = {
	state: string;
	verifier: string;
	redirectUri: string;
	studyUrl: string;
	showImport: boolean;
};

export type LichessLoginResult = {
	accessToken: string;
	studyUrl: string;
	showImport: boolean;
};

function readPendingLogin(): PendingLogin | null {
	const stored = sessionStorage.getItem(PENDING_LOGIN_KEY);
	if (!stored) return null;

	try {
		return JSON.parse(stored) as PendingLogin;
	} catch {
		return null;
	}
}

export function getLichessAccessToken(): string {
	const owner = sessionStorage.getItem(LICHESS_TOKEN_OWNER_KEY);
	if (owner && owner !== activeUserId()) {
		clearLichessAuth();
		return "";
	}
	return sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? "";
}

export function clearLichessAuth() {
	sessionStorage.removeItem(PENDING_LOGIN_KEY);
	sessionStorage.removeItem(ACCESS_TOKEN_KEY);
	sessionStorage.removeItem(LICHESS_TOKEN_OWNER_KEY);
}

export async function startLichessLogin({
	studyUrl,
	showImport,
}: {
	studyUrl: string;
	showImport: boolean;
}): Promise<void> {
	const state = randomOAuthValue();
	const verifier = randomOAuthValue();
	const redirectUri = `${window.location.origin}${window.location.pathname}`;
	const pending: PendingLogin = { state, verifier, redirectUri, studyUrl, showImport };

	sessionStorage.setItem(PENDING_LOGIN_KEY, JSON.stringify(pending));
	sessionStorage.removeItem(LICHESS_TOKEN_OWNER_KEY);

	const parameters = new URLSearchParams({
		response_type: "code",
		client_id: CLIENT_ID,
		redirect_uri: redirectUri,
		code_challenge_method: "S256",
		code_challenge: await oauthCodeChallenge(verifier),
		scope: "study:read",
		state,
	});

	window.location.assign(`${AUTHORIZATION_URL}?${parameters}`);
}

export async function finishLichessLogin(): Promise<LichessLoginResult | null> {
	const parameters = new URLSearchParams(window.location.search);
	const code = parameters.get("code");
	const oauthError = parameters.get("error");

	if (!code && !oauthError) return null;

	const pending = readPendingLogin();
	sessionStorage.removeItem(PENDING_LOGIN_KEY);
	clearOAuthCallbackParameters();

	if (oauthError) {
		throw new Error(
			oauthError === "access_denied"
				? i18n.global.t("errors.signInCancelled")
				: i18n.global.t("errors.signInFailed")
		);
	}

	if (!pending || !code || parameters.get("state") !== pending.state) {
		throw new Error("Lichess sign-in could not be verified. Please try again");
	}

	const accessToken = await exchangeLichessCode({
		code,
		verifier: pending.verifier,
		redirectUri: pending.redirectUri,
		clientId: CLIENT_ID,
	});

	sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);

	return {
		accessToken,
		studyUrl: pending.studyUrl,
		showImport: pending.showImport,
	};
}
