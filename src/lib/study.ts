import { i18n } from "../i18n";
import { parseStudy } from "./repertoire";
import { fetchWithTimeout } from "./timeout-fetch";
import type { Study } from "./types";

export type StudyReference = {
	id: string;
	chapterId?: string;
	url: string;
};

export function parseStudyReference(input: string): StudyReference {
	const value = input.trim();

	if (/^[a-zA-Z0-9]{8}$/u.test(value)) {
		return { id: value, url: `https://lichess.org/study/${value}` };
	}

	let url: URL;

	try {
		url = new URL(value.startsWith("lichess.org/") ? `https://${value}` : value);
	} catch {
		throw new Error(i18n.global.t("errors.pasteStudyUrl"));
	}

	if (url.hostname !== "lichess.org" && url.hostname !== "www.lichess.org") {
		throw new Error(i18n.global.t("errors.onlyLichess"));
	}

	const match = url.pathname.match(/^\/study\/([a-zA-Z0-9]{8})(?:\/([a-zA-Z0-9]{8}))?\/?$/u);

	if (!match?.[1]) {
		throw new Error(i18n.global.t("errors.invalidStudyUrl"));
	}

	return {
		id: match[1],
		chapterId: match[2],
		url: `https://lichess.org/study/${match[1]}`,
	};
}

export async function fetchStudy({
	input,
	accessToken,
}: {
	input: string;
	accessToken?: string;
}): Promise<Study> {
	const reference = parseStudyReference(input);
	const response = await fetchWithTimeout(
		`https://lichess.org/api/study/${reference.id}.pgn`,
		{
			// Lichess caches public PGNs for 15s and debounces study.updatedAt by 5s, so a
			// normal or conditional fetch right after an edit can return a stale PGN.
			cache: "no-store",
			headers: {
				Accept: "application/x-chess-pgn",
				...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
			},
		},
		25_000
	);

	if (response.status === 401 || response.status === 403) {
		throw new Error(i18n.global.t("errors.lichessAuthFailed"));
	}

	if (response.status === 404) {
		throw new Error(i18n.global.t("errors.studyNotFound"));
	}

	if (!response.ok) {
		throw new Error(i18n.global.t("errors.lichessHttp", { status: response.status }));
	}

	return parseStudy({ id: reference.id, url: reference.url, pgn: await response.text() });
}
