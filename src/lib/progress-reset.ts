import type { CardProgress } from "./types";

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
