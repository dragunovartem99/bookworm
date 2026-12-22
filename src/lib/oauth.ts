function base64UrlEncode(bytes: Uint8Array): string {
	let binary = "";

	for (const byte of bytes) binary += String.fromCodePoint(byte);

	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function randomOAuthValue(): string {
	return base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
}

export async function oauthCodeChallenge(verifier: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
	return base64UrlEncode(new Uint8Array(digest));
}

export function clearOAuthCallbackParameters() {
	const parameters = new URLSearchParams(window.location.search);

	for (const parameter of ["code", "state", "error", "error_description"]) {
		parameters.delete(parameter);
	}

	const query = parameters.toString();
	const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
	history.replaceState(null, "", url);
}
