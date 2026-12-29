import { runTaskPool } from "./lichess-account";
import { fetchStudy } from "./study";
import type { Study } from "./types";

// Downloads PGNs straight from Lichess and reports which IDs failed so the caller
// can keep them in pendingStudyIds for a later retry (never treated as deletions).
export async function downloadMissingStudies({
	ids,
	accessToken,
	onDownloaded,
}: {
	ids: string[];
	accessToken: string;
	onDownloaded: (study: Study) => void;
}): Promise<{ failedIds: string[] }> {
	const failed = new Set<string>();
	await runTaskPool({
		items: ids,
		concurrency: 3,
		onError: (id) => {
			failed.add(id);
		},
		run: async (id) => {
			const study = await fetchStudy({ input: id, accessToken: accessToken || undefined });
			onDownloaded(study);
		},
	});
	return { failedIds: [...failed] };
}
