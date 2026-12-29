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

// Returns the delay in ms until the earliest pending retry (undefined when no
// pending study is scheduled for a later retry). Callers use it to wake up sync.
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
}): Promise<{ retryDelayMs?: number }> {
	const now = Date.now();
	const eligibleIds = ids.filter(
		(id) => (retryByKey.get(keyFor(userId, id))?.retryAt ?? 0) <= now
	);
	const toDownload = eligibleIds.slice(0, MAX_DOWNLOADS_PER_ROUND);

	const { failedIds } = await downloadMissingStudies({
		ids: toDownload,
		accessToken,
		onDownloaded: (study) => {
			if (!isCurrent()) return;
			forgetStudyRetry(userId, study.id);
			onDownloaded(study);
		},
	});
	if (!isCurrent()) return {};

	const failedAt = Date.now();
	for (const id of failedIds) {
		const key = keyFor(userId, id);
		const failures = (retryByKey.get(key)?.failures ?? 0) + 1;
		const delayMs = Math.min(15 * 60_000, 30_000 * 2 ** Math.min(failures - 1, 5));
		retryByKey.set(key, { failures, retryAt: failedAt + delayMs });
	}

	// A capped round with unattempted IDs must schedule the next batch even when
	// every attempted download succeeded.
	if (toDownload.length < eligibleIds.length) return { retryDelayMs: 0 };

	const retryDelays = ids
		.map((id) => retryByKey.get(keyFor(userId, id))?.retryAt)
		.filter((retryAt): retryAt is number => retryAt !== undefined)
		.map((retryAt) => Math.max(0, retryAt - Date.now()));
	return retryDelays.length > 0 ? { retryDelayMs: Math.min(...retryDelays) } : {};
}
