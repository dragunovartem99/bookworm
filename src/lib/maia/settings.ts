export const MAIA_ELO_MIN = 600;
export const MAIA_ELO_MAX = 2600;
export const MAIA_ELO_DEFAULT = 1500;

export type MaiaSettings = {
	elo: number;
	temperature: number;
	topP: number;
};

// Training sparring uses Maia3's concentrated preset (`sample_from_logits`): cuts the blunder
// tail and plays near argmax (~40 Elo below it in the 3,000-game arena vs ~300 Elo for full softmax).
// t-chess keeps full softmax on purpose for its human-like persona.
export const MAIA_SAMPLING = { temperature: 0.5, topP: 0.9 } as const;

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
