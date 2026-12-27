import { describe, expect, it } from "vitest";

import {
	clampElo,
	MAIA_ELO_DEFAULT,
	MAIA_ELO_MAX,
	MAIA_ELO_MIN,
	maiaSettingsFor,
} from "./settings";

describe("settings", () => {
	it("clamps Elo to the trained range", () => {
		expect(clampElo(100)).toBe(MAIA_ELO_MIN);
		expect(clampElo(9999)).toBe(MAIA_ELO_MAX);
		expect(clampElo(Number.NaN)).toBe(MAIA_ELO_DEFAULT);
		expect(clampElo(1520.4)).toBe(1520);
	});

	it("uses full-softmax sampling for every Elo so strength matches the rating", () => {
		for (const elo of [600, 1500, 2600]) {
			expect(maiaSettingsFor(elo)).toEqual({ elo, temperature: 1, topP: 1 });
		}
	});
});
