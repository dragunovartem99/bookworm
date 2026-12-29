// Lichess reads a FEN from the path with spaces spelled as underscores.
export function lichessAnalysisUrl({ fen }: { fen: string }): string {
	return `https://lichess.org/analysis/standard/${fen.replaceAll(" ", "_")}`;
}
