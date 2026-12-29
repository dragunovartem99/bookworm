// Lichess's /analysis/pgn/* route URL-decodes the path and then replaces "_" and "+" with
// spaces, so spaces go in as "_" and SAN check "+" markers (optional for PGN parsers) are
// omitted to survive that replacement.
const BOILERPLATE_TAG = /^\[(Event|Site|Date|Round|White|Black|Result)\b/u;

import type { BoardColor } from "./types";

export function lichessPgnAnalysisUrl({
	pgn,
	orientation,
}: {
	pgn: string;
	orientation?: BoardColor;
}): string {
	const lines = pgn.replaceAll("\r\n", "\n").split("\n");
	const tags = lines
		.map((line) => line.trim())
		.filter((line) => line.startsWith("[") && !BOILERPLATE_TAG.test(line));
	const moves = lines
		.filter((line) => !line.trim().startsWith("["))
		.join(" ")
		.replaceAll(/\s+/gu, " ")
		.trim();
	const compact = [...tags, moves].filter(Boolean).join("\n");
	const urlPgn = compact.replaceAll("+", "").replaceAll(" ", "_");

	const query = orientation === "black" ? "?color=black" : "";
	return `https://lichess.org/analysis/pgn/${encodeURIComponent(urlPgn)}${query}`;
}
