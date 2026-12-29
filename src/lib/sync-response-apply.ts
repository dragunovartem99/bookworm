import { cardToRemote, putOutboxCard, putOutboxStats, putOutboxStudy } from "./outbox";
import type { Outbox } from "./outbox";
import { studyTitle, studyUpdatedMs } from "./study-updates";
import { ackSentEntries } from "./sync-ack";
import type { SentBatch } from "./sync-ack";
import { applyServerProgress, applyServerResets } from "./sync-progress-merge";
import { applyServerStudies } from "./sync-study-merge";
import type { SyncResponse } from "./sync-types";
import type { PersistedState, UserStats } from "./types";

export type EngineSnapshot = { state: PersistedState; outbox: Outbox };

export function requeueAllLocal(state: PersistedState, outbox: Outbox): Outbox {
	let next = outbox;
	const now = Date.now();
	for (const study of state.studies) {
		next = putOutboxStudy({
			outbox: next,
			entry: {
				studyId: study.id,
				title: studyTitle(study),
				color: study.color ?? "white",
				deleted: false,
				updatedAt: studyUpdatedMs(study) || now,
			},
		});
	}
	for (const [key, card] of Object.entries(state.progress)) {
		next = putOutboxCard({ outbox: next, entry: cardToRemote({ cardKey: key, card }) });
	}
	return state.stats ? putOutboxStats({ outbox: next, stats: state.stats }) : next;
}

function mergeStats(local?: UserStats, server?: UserStats): UserStats | undefined {
	if (!server) return local;
	if (!local || server.updatedAt >= local.updatedAt) return server;
	return local;
}

export function applyEngineResponse(options: {
	latest: EngineSnapshot;
	response: SyncResponse;
	sent: SentBatch;
	epochChanged: boolean;
}): { next: EngineSnapshot; fetchIds: string[]; removeIds: string[] } {
	const { latest, response } = options;
	let outbox = options.epochChanged
		? requeueAllLocal(latest.state, latest.outbox)
		: latest.outbox;
	outbox = ackSentEntries({ outbox, sent: options.sent });

	const afterCards = applyServerProgress({
		progress: latest.state.progress,
		outbox,
		serverCards: response.progress,
	});
	const mergedStudies = applyServerStudies({
		studies: latest.state.studies,
		progress: afterCards.progress,
		outbox: afterCards.outbox,
		serverStudies: response.studies,
	});
	// Apply scope watermarks last so reset-covered cards are removed even if
	// they also appeared in progress payloads (server already filters them too).
	const afterResets = applyServerResets({
		progress: mergedStudies.progress,
		outbox: mergedStudies.outbox,
		serverResets: response.resets,
	});
	const nextStats = mergeStats(latest.state.stats, response.stats);
	const state: PersistedState = {
		...latest.state,
		studies: mergedStudies.studies,
		progress: afterResets.progress,
		...(nextStats ? { stats: nextStats } : {}),
	};
	return {
		next: { state, outbox: afterResets.outbox },
		fetchIds: mergedStudies.fetchIds,
		removeIds: mergedStudies.removeIds,
	};
}
