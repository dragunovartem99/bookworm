import { i18n } from "../i18n";
import type { AuthSession, SyncPush, SyncResponse } from "./sync-types";
import { fetchWithTimeout } from "./timeout-fetch";

const DEFAULT_API_URL = "https://bookworm.dragunov.dev";

export class SyncApiError extends Error {
	readonly status: number;

	constructor({ status, message }: { status: number; message: string }) {
		super(message);
		this.name = "SyncApiError";
		this.status = status;
	}
}

function baseUrl(override?: string): string {
	const env = import.meta.env.VITE_BOOKWORM_API_URL as string | undefined;
	return (override || env || DEFAULT_API_URL).replace(/\/+$/u, "");
}

async function apiRequest<T>(
	path: string,
	options: { method?: string; body?: unknown; sessionToken?: string; apiUrl?: string } = {}
): Promise<T> {
	const headers: Record<string, string> = { Accept: "application/json" };
	if (options.body !== undefined) headers["Content-Type"] = "application/json";
	if (options.sessionToken) headers.Authorization = `Bearer ${options.sessionToken}`;

	let response: Response;
	try {
		response = await fetchWithTimeout(
			`${baseUrl(options.apiUrl)}${path}`,
			{
				method: options.method ?? "GET",
				headers,
				...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
			},
			15_000
		);
	} catch {
		throw new SyncApiError({ status: 0, message: i18n.global.t("errors.syncNetwork") });
	}

	if (!response.ok) {
		const payload = (await response.json().catch(() => ({}))) as { error?: unknown };
		const fallback = i18n.global.t("errors.syncHttp", { status: response.status });
		throw new SyncApiError({
			status: response.status,
			message: typeof payload.error === "string" ? payload.error : fallback,
		});
	}

	if (response.status === 204) return undefined as T;
	return (await response.json()) as T;
}

export function createSessionWithLichess(options: {
	lichessToken: string;
	apiUrl?: string;
}): Promise<AuthSession> {
	return apiRequest<AuthSession>("/auth/lichess", {
		method: "POST",
		body: { accessToken: options.lichessToken },
		...(options.apiUrl ? { apiUrl: options.apiUrl } : {}),
	});
}

export async function fetchServerLichessToken(options: {
	sessionToken: string;
	apiUrl?: string;
}): Promise<string> {
	try {
		const result = await apiRequest<{ accessToken: string }>("/auth/lichess/token", {
			sessionToken: options.sessionToken,
			...(options.apiUrl ? { apiUrl: options.apiUrl } : {}),
		});
		return result.accessToken;
	} catch (caught) {
		if (caught instanceof SyncApiError && caught.status === 404) return "";
		throw caught;
	}
}

export function pullServerSync(options: {
	sessionToken: string;
	since: number;
}): Promise<SyncResponse> {
	return apiRequest<SyncResponse>(`/sync?since=${options.since}`, {
		sessionToken: options.sessionToken,
	});
}

export function pushServerSync(options: {
	sessionToken: string;
	body: SyncPush;
}): Promise<SyncResponse> {
	return apiRequest<SyncResponse>("/sync", {
		method: "POST",
		sessionToken: options.sessionToken,
		body: options.body,
	});
}
