import { findMoveById, moveProgressKey } from "./card-path";
import { chapterPositions } from "./repertoire";
import type { CardProgress, Chapter, Study } from "./types";

type ProgressMap = Record<string, CardProgress>;

export function migrateMoveProgress({
	studies,
	progress,
}: {
	studies: Study[];
	progress: ProgressMap;
}): ProgressMap {
	const migrated: ProgressMap = {};

	for (const [key, value] of Object.entries(progress)) {
		const [studyId, chapterId, color, positionId] = key.split(":");
		const study = studies.find((item) => item.id === studyId);
		const chapter = study?.chapters.find((item) => item.id === chapterId);

		if (!chapter || (color !== "white" && color !== "black") || !positionId) {
			migrated[key] = value;
			continue;
		}

		const position = chapterPositions({ chapter, color }).find(
			(item) => item.id === positionId
		);
		const move = position?.moves[0];

		if (!move) {
			migrated[key] = value;
			continue;
		}
		migrated[[studyId, chapterId, color, move.id].join(":")] = value;
	}

	return migrated;
}

// Rewrites legacy positional move ids (e.g. "0.2.1") to canonical UCI paths.
export function migrateCanonicalCardKeys({
	studies,
	progress,
}: {
	studies: Study[];
	progress: ProgressMap;
}): ProgressMap {
	const migrated: ProgressMap = {};

	for (const [key, card] of Object.entries(progress)) {
		const next = canonicalKeyFor({ studies, legacyKey: key });
		if (!next) continue;

		const existing = migrated[next];
		if (!existing || (card.lastReviewed ?? "") >= (existing.lastReviewed ?? "")) {
			migrated[next] = card;
		}
	}

	return migrated;
}

function canonicalKeyFor({
	studies,
	legacyKey,
}: {
	studies: Study[];
	legacyKey: string;
}): string | undefined {
	const [studyId, chapterId, color, legacyId] = legacyKey.split(":");
	if (!studyId || !chapterId || !legacyId) return undefined;
	if (color !== "white" && color !== "black") return undefined;

	const chapter = findChapter({ studies, studyId, chapterId });
	const move = chapter ? findMoveById({ moves: chapter.moves, id: legacyId }) : undefined;
	if (!chapter || !move) return undefined;

	return moveProgressKey({ studyId, chapter, color, moveId: move.id });
}

function findChapter({
	studies,
	studyId,
	chapterId,
}: {
	studies: Study[];
	studyId: string;
	chapterId: string;
}): Chapter | undefined {
	return studies.find((item) => item.id === studyId)?.chapters.find((c) => c.id === chapterId);
}
