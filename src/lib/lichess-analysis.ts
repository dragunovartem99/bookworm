// Lichess's /analysis/pgn/* route URL-decodes the path and then replaces "_" and "+" with
// spaces, so spaces go in as "_" and SAN check "+" markers (optional for PGN parsers) are
// omitted to survive that replacement.
export function lichessPgnAnalysisUrl({ pgn }: { pgn: string }): string {
	const urlPgn = pgn.replaceAll("\r\n", "\n").replaceAll("+", "").replaceAll(" ", "_");
	return `https://lichess.org/analysis/pgn/${encodeURIComponent(urlPgn)}`;
}
