const FIGURINES: Record<string, string> = {
	K: "♔",
	Q: "♕",
	R: "♖",
	B: "♗",
	N: "♘",
};

const SAN_PATTERN = /(\b(?:O-O(?:-O)?|(?:[KQRBN][a-h1-8]?|[a-h])?x?[a-h][1-8](?:=[QRBN])?)[+#]?)/u;

export function toFigurines(san: string): string {
	return san.replaceAll(/[KQRBN]/gu, (letter) => FIGURINES[letter]!);
}

export function splitMoves(message: string): { text: string; move: boolean }[] {
	return message
		.split(SAN_PATTERN)
		.filter(Boolean)
		.map((text, index) => ({ text, move: index % 2 === 1 }));
}
