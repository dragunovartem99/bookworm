import { downloadMissingStudies } from "./study-downloads";
import type { Study } from "./types";

type RetryEntry = { failures: number; retryAt: number };
const retryByKey = new Map<string, RetryEntry>();
const MAX_DOWNLOADS_PER_ROUND = 20;

function keyFor(userId: string, studyId: string): string {
	return `${userId}:${studyId}`;
}

export function forgetStudyRetry(userId: string, studyId: string): void {
	retryByKey.delete(keyFor(userId, studyId));
}

export async function retryMissingStudyDownloads({
	userId,
	ids,
	accessToken,
	isCurrent,
	onDownloaded,
}: {
	userId: string;
	ids: string[];
	accessToken: string;
	isCurrent: () => boolean;
	onDownloaded: (study: Study) => void;
}): Promise<void> {
	const now = Date.now();
	const toDownload = ids
		.filter((id) => (retryByKey.get(keyFor(userId, id))?.retryAt ?? 0) <= now)
		.slice(0, MAX_DOWNLOADS_PER_ROUND);

	const { failedIds } = await downloadMissingStudies({
		ids: toDownload,
		accessToken,
		onDownloaded: (study) => {
			if (!isCurrent()) return;
			forgetStudyRetry(userId, study.id);
			onDownloaded(study);
		},
	});
	if (!isCurrent()) return;

	const failedAt = Date.now();
	for (const id of failedIds) {
		const key = keyFor(userId, id);
		const failures = (retryByKey.get(key)?.failures ?? 0) + 1;
		const delayMs = Math.min(15 * 60_000, 30_000 * 2 ** Math.min(failures - 1, 5));
		retryByKey.set(key, { failures, retryAt: failedAt + delayMs });
	}
}
