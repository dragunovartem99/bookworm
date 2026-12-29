import { runTaskPool } from "./lichess-account";
import { fetchStudy } from "./study";
import type { Study } from "./types";

export async function importStudiesByIds({
	ids,
	accessToken,
	onProgress,
}: {
	ids: string[];
	accessToken: string;
	onProgress?: (done: number) => void;
}): Promise<{ imported: Study[]; failed: number }> {
	const imported: Study[] = [];
	let failed = 0;
	let done = 0;

	await runTaskPool({
		items: ids,
		concurrency: 3,
		run: async (id) => {
			try {
				imported.push(
					await fetchStudy({ input: id, accessToken: accessToken || undefined })
				);
			} catch {
				failed++;
			} finally {
				done++;
				onProgress?.(done);
			}
		},
	});

	return { imported, failed };
}
