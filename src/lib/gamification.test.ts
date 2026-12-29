import { describe, expect, it } from "vitest";

import { applyReviewReward, streakTone } from "./gamification";

const day = (d: number, h = 12) => new Date(2026, 11, d, h, 0, 0);

describe("gamification rewards", () => {
	it("awards +10 only for unaided recalls and keeps streak across correct answers", () => {
		const s1 = applyReviewReward({ result: "guided", now: day(28) });
		expect(s1).toMatchObject({ totalPoints: 0, streakDays: 1 });

		const s2 = applyReviewReward({ stats: s1, result: "recalled", now: day(28, 14) });
		expect(s2).toMatchObject({ totalPoints: 10, streakDays: 1 });

		const s3 = applyReviewReward({ stats: s2, result: "recalled", now: day(29) });
		expect(s3).toMatchObject({ totalPoints: 20, streakDays: 2 });

		const s4 = applyReviewReward({ stats: s3, result: "failed", now: day(30) });
		expect(s4).toBe(s3);
	});

	it("resets broken streak to one and computes tones by calendar day", () => {
		const twoDay = applyReviewReward({ result: "recalled", now: day(28) });
		const nextDay = applyReviewReward({ stats: twoDay, result: "guided", now: day(29) });
		expect(nextDay.streakDays).toBe(2);

		const broken = applyReviewReward({ stats: nextDay, result: "recalled", now: day(31) });
		expect(broken).toMatchObject({ totalPoints: 20, streakDays: 1 });

		expect(streakTone({ stats: nextDay, now: day(30, 1) })).toBe("pending");
		expect(streakTone({ stats: nextDay, now: day(29, 20) })).toBe("active");
		expect(streakTone({ stats: nextDay, now: day(31) })).toBe("none");
	});
});
