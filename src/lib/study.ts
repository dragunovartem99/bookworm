import { parseStudy } from "./repertoire";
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
		throw new Error("Paste a Lichess study URL or its 8-character ID");
	}

	if (url.hostname !== "lichess.org" && url.hostname !== "www.lichess.org") {
		throw new Error("Only public Lichess studies are supported");
	}

	const match = url.pathname.match(/^\/study\/([a-zA-Z0-9]{8})(?:\/([a-zA-Z0-9]{8}))?\/?$/u);

	if (!match?.[1]) {
		throw new Error("This does not look like a Lichess study URL");
	}

	return {
		id: match[1],
		chapterId: match[2],
		url: `https://lichess.org/study/${match[1]}`,
	};
}

export async function fetchStudy(input: string): Promise<Study> {
	const reference = parseStudyReference(input);
	const response = await fetch(`https://lichess.org/api/study/${reference.id}.pgn`, {
		headers: { Accept: "application/x-chess-pgn" },
	});

	if (response.status === 404) {
		throw new Error("Study not found. Check the URL and make sure it is public");
	}

	if (!response.ok) {
		throw new Error(`Lichess could not provide this study (HTTP ${response.status})`);
	}

	return parseStudy({ id: reference.id, url: reference.url, pgn: await response.text() });
}
