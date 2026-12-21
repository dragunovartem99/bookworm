import { chapterPositions } from "./repertoire";
import type { BoardColor, CardProgress, Study } from "./types";

export function migrateMoveProgress({
	studies,
	progress,
}: {
	studies: Study[];
	progress: Record<string, CardProgress>;
}): Record<string, CardProgress> {
	const migrated: Record<string, CardProgress> = {};

	for (const [key, value] of Object.entries(progress)) {
		const [studyId, chapterId, color, positionId] = key.split(":");
		const study = studies.find((item) => item.id === studyId);
		const chapter = study?.chapters.find((item) => item.id === chapterId);

		if (!chapter || (color !== "white" && color !== "black") || !positionId) {
			migrated[key] = value;
			continue;
		}

		const position = chapterPositions({ chapter, color: color as BoardColor }).find(
			(item) => item.id === positionId
		);

		if (!position || position.moves.length === 0) {
			migrated[key] = value;
			continue;
		}

		const move = position.moves[0]!;
		migrated[[studyId, chapterId, color, move.id].join(":")] = value;
	}

	return migrated;
}
