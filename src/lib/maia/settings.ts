import { MAIA_SAMPLING, clampMaiaElo } from "@dragunovartem99/maia";

export { MAIA_ELO_DEFAULT, MAIA_ELO_MAX, MAIA_ELO_MIN, MAIA_SAMPLING } from "@dragunovartem99/maia";

export type MaiaSettings = {
	elo: number;
	temperature: number;
	topP: number;
};

// Training sparring uses Maia3's concentrated preset: cuts the blunder tail while keeping
// typical human moves at the chosen Lichess blitz Elo.
export function clampElo(elo: number): number {
	return clampMaiaElo(elo);
}

export function maiaSettingsFor(elo: number): MaiaSettings {
	return {
		elo: clampElo(elo),
		temperature: MAIA_SAMPLING.temperature,
		topP: MAIA_SAMPLING.topP,
	};
}
