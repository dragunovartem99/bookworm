import { i18n } from "../i18n";
import { fetchWithTimeout } from "./timeout-fetch";

const TOKEN_URL = "https://lichess.org/api/token";

export async function exchangeLichessCode({
	code,
	verifier,
	redirectUri,
	clientId,
}: {
	code: string;
	verifier: string;
	redirectUri: string;
	clientId: string;
}): Promise<string> {
	const response = await fetchWithTimeout(
		TOKEN_URL,
		{
			method: "POST",
			headers: {
				"Accept": "application/json",
				"Content-Type": "application/x-www-form-urlencoded",
			},
			body: new URLSearchParams({
				grant_type: "authorization_code",
				code,
				code_verifier: verifier,
				redirect_uri: redirectUri,
				client_id: clientId,
			}),
		},
		15_000
	);

	if (!response.ok) {
		throw new Error(i18n.global.t("errors.tokenHttp", { status: response.status }));
	}

	const result = (await response.json()) as { access_token?: unknown };

	if (typeof result.access_token !== "string" || !result.access_token) {
		throw new Error(i18n.global.t("errors.invalidToken"));
	}

	return result.access_token;
}
