export const MAIA_ELO_MIN = 600;
export const MAIA_ELO_MAX = 2600;
export const MAIA_ELO_DEFAULT = 1500;

export type MaiaSettings = {
	elo: number;
	temperature: number;
	topP: number;
};

// Full softmax over legal moves with no top-p pruning: Maia plays as an opponent in Free Play, so
// it must keep the human error tail of the chosen Elo rather than cut blunders and outplay the label.
export const MAIA_SAMPLING = { temperature: 1, topP: 1 } as const;

// Paper (Chessformer): Elo interpolates weak/strong embeddings and was trained on 22 Lichess
// blitz bins (600–2600 in 100-point steps plus the two tails). Any integer in this range is valid.
export function clampElo(elo: number): number {
	if (!Number.isFinite(elo)) return MAIA_ELO_DEFAULT;
	return Math.min(MAIA_ELO_MAX, Math.max(MAIA_ELO_MIN, Math.round(elo)));
}

export function maiaSettingsFor(elo: number): MaiaSettings {
	return {
		elo: clampElo(elo),
		temperature: MAIA_SAMPLING.temperature,
		topP: MAIA_SAMPLING.topP,
	};
}
