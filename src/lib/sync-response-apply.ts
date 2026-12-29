import { cardToRemote, putOutboxCard, putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import { studyTitle, studyUpdatedMs } from "./study-updates";
import { ackSentEntries } from "./sync-ack";
import { applyServerProgress } from "./sync-progress-merge";
import { applyServerStudies } from "./sync-study-merge";
import type { SyncPush, SyncResponse } from "./sync-types";
import type { PersistedState, UserStats } from "./types";

export type EngineSnapshot = { state: PersistedState; outbox: Outbox };

export function requeueAllLocal(state: PersistedState, outbox: Outbox): Outbox {
	let next = outbox;
	for (const study of state.studies) {
		const existing = next.studies[study.id];
		next = putOutboxStudy(next, {
			studyId: study.id,
			title: studyTitle(study),
			color: existing?.color ?? "white",
			chapterId: existing?.chapterId ?? "",
			deleted: false,
			updatedAt: studyUpdatedMs(study) || Date.now(),
		});
	}
	for (const [key, card] of Object.entries(state.progress)) {
		next = putOutboxCard(next, cardToRemote(key, card));
	}
	return state.stats ? { ...next, stats: state.stats } : next;
}

function mergeStats(
	local?: UserStats,
	pending?: UserStats,
	server?: UserStats
): UserStats | undefined {
	if (!server) return local;
	if (pending && pending.updatedAt > server.updatedAt) return local;
	if (!local || server.updatedAt >= local.updatedAt) return server;
	return local;
}

export function applyEngineResponse(options: {
	latest: EngineSnapshot;
	response: SyncResponse;
	sent: Pick<SyncPush, "studies" | "progress" | "stats">;
	epochChanged: boolean;
}): { next: EngineSnapshot; fetchIds: string[]; removeIds: string[] } {
	const { latest, response } = options;
	let outbox = options.epochChanged
		? requeueAllLocal(latest.state, latest.outbox)
		: latest.outbox;
	outbox = ackSentEntries({ outbox, sent: options.sent });
	const mergedCards = applyServerProgress({
		progress: latest.state.progress,
		outbox,
		serverCards: response.progress,
	});
	const mergedStudies = applyServerStudies({
		studies: latest.state.studies,
		progress: mergedCards.progress,
		outbox: mergedCards.outbox,
		serverStudies: response.studies,
	});
	const nextStats = mergeStats(latest.state.stats, mergedStudies.outbox.stats, response.stats);
	const state: PersistedState = {
		...latest.state,
		studies: mergedStudies.studies,
		progress: mergedStudies.progress,
		...(nextStats ? { stats: nextStats } : {}),
	};
	return {
		next: { state, outbox: mergedStudies.outbox },
		fetchIds: mergedStudies.fetchIds,
		removeIds: mergedStudies.removeIds,
	};
}
