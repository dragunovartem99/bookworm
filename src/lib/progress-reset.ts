import { moveProgressKey } from "./card-path";
import { chapterCards } from "./repertoire";
import type { BoardColor, CardProgress, Study } from "./types";

const colors: BoardColor[] = ["white", "black"];

type ProgressMap = Record<string, CardProgress>;

function withoutPrefix({
	progress,
	prefix,
}: {
	progress: ProgressMap;
	prefix: string;
}): ProgressMap {
	return Object.fromEntries(Object.entries(progress).filter(([key]) => !key.startsWith(prefix)));
}

export function withoutStudyProgress({
	progress,
	studyId,
}: {
	progress: ProgressMap;
	studyId: string;
}): ProgressMap {
	return withoutPrefix({ progress, prefix: `${studyId}:` });
}

export function withoutOrphanedStudyProgress({
	progress,
	study,
}: {
	progress: ProgressMap;
	study: Study;
}): ProgressMap {
	const validKeys = new Set(
		study.chapters.flatMap((chapter) =>
			colors.flatMap((color) =>
				chapterCards({ chapter, color }).map((card) =>
					moveProgressKey({
						studyId: study.id,
						chapter,
						color,
						moveId: card.move.id,
					})
				)
			)
		)
	);
	const prefix = `${study.id}:`;

	return Object.fromEntries(
		Object.entries(progress).filter(([key]) => !key.startsWith(prefix) || validKeys.has(key))
	);
}

export function withoutChapterProgress({
	progress,
	studyId,
	chapterId,
}: {
	progress: ProgressMap;
	studyId: string;
	chapterId: string;
}): ProgressMap {
	return withoutPrefix({ progress, prefix: `${studyId}:${chapterId}:` });
}
