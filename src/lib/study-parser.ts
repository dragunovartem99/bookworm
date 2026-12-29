import { DEFAULT_POSITION } from "chess.js";
import { parsePgn } from "chessops/pgn";

import { i18n } from "../i18n";
import { buildMoves } from "./pgn-moves";
import type { Chapter, Study } from "./types";

function chapterId({ site, studyId, index }: { site?: string; studyId: string; index: number }) {
	const match = site?.match(/\/study\/[^/]+\/([^/?#]+)/u);

	return match?.[1] ?? `${studyId}-chapter-${index + 1}`;
}

export function parseStudy({
	id,
	url,
	pgn,
	now = new Date(),
}: {
	id: string;
	url: string;
	pgn: string;
	now?: Date;
}): Study {
	const games = parsePgn(pgn);

	if (games.length === 0) throw new Error(i18n.global.t("errors.studyNoChapters"));

	const chapters = games.map((game, index): Chapter => {
		const fen = game.headers.get("FEN") ?? DEFAULT_POSITION;

		return {
			id: chapterId({
				site: game.headers.get("ChapterURL") ?? game.headers.get("Site"),
				studyId: id,
				index,
			}),
			title:
				game.headers.get("ChapterName") ??
				game.headers.get("Event") ??
				i18n.global.t("errors.fallbackChapter", { number: index + 1 }),
			fen,
			moves: buildMoves({ node: game.moves, fen }),
		};
	});

	return {
		id,
		url,
		title:
			games[0]?.headers.get("StudyName") ?? i18n.global.t("errors.defaultStudyTitle", { id }),
		importedAt: now.toISOString(),
		updatedAt: now.toISOString(),
		chapters,
	};
}
