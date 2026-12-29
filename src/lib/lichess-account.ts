import { i18n } from "../i18n";
import { fetchWithTimeout } from "./timeout-fetch";

export type LichessStudySummary = {
	id: string;
	title: string;
	createdAt: number;
	updatedAt: number;
};

// Lists public, unlisted and (with study:read token) private studies of a user.
// Lichess streams NDJSON: one JSON object per line, fields id/name/createdAt/updatedAt.
export async function fetchOwnerStudies({
	username,
	accessToken,
}: {
	username: string;
	accessToken: string;
}): Promise<LichessStudySummary[]> {
	const response = await fetchWithTimeout(
		`https://lichess.org/api/study/by/${encodeURIComponent(username)}`,
		{
			cache: "no-store",
			headers: {
				Accept: "application/x-ndjson",
				...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
			},
		},
		15_000
	);

	if (response.status === 401 || response.status === 403) {
		throw new Error(i18n.global.t("errors.studyListAuth"));
	}
	if (!response.ok) {
		throw new Error(i18n.global.t("errors.lichessHttp", { status: response.status }));
	}

	return parseStudyNdjson(await response.text()).toSorted((a, b) => b.updatedAt - a.updatedAt);
}

function parseStudyNdjson(text: string): LichessStudySummary[] {
	const studies: LichessStudySummary[] = [];

	for (const line of text.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;

		try {
			const raw = JSON.parse(trimmed) as Record<string, unknown>;
			if (typeof raw.id !== "string" || !/^[a-zA-Z0-9]{8}$/u.test(raw.id)) continue;
			studies.push({
				id: raw.id,
				title: typeof raw.name === "string" && raw.name ? raw.name : raw.id,
				createdAt: typeof raw.createdAt === "number" ? raw.createdAt : 0,
				updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
			});
		} catch {
			// Skip malformed stream lines rather than failing the whole list.
		}
	}

	return studies;
}

// Runs tasks through a small worker pool (Lichess rate-limit friendly) without
// firing everything at once. One worker failure never rejects the pool.
export async function runTaskPool<T>({
	items,
	concurrency = 3,
	run,
	onError,
}: {
	items: readonly T[];
	concurrency?: number;
	run: (item: T) => Promise<void>;
	onError?: (item: T) => void;
}): Promise<void> {
	let cursor = 0;

	async function worker(): Promise<void> {
		const index = cursor++;
		if (index >= items.length) return;

		try {
			await run(items[index]!);
		} catch {
			onError?.(items[index]!);
		}
		await worker();
	}

	const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
	await Promise.all(workers);
}
