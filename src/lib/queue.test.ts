import { describe, expect, it } from "vitest";

import { getQueueStats, hasDueCards, pickNextCard } from "./queue";
import { reviewCard } from "./scheduler";
import type { CardProgress, TrainingCard, TrainingPosition } from "./types";

function card({ id, line, order }: { id: string; line: string[]; order: number }): TrainingCard {
	const path = line.map((san, index) => ({
		id: `${id}-${index}`,
		san,
		from: "a1",
		to: "a2",
		fen: "",
		children: [],
	}));
	const position: TrainingPosition = {
		id,
		branchLevel: 0,
		fen: "",
		moves: [],
		path,
	};

	return { position, move: path.at(-1) ?? path[0]!, order };
}

const now = new Date("2026-01-01T00:00:00.000Z");
const options = { progressFor: () => undefined, force: false, now };

function progress(due: string): CardProgress {
	return { due, interval: 1, reviews: 1, lapses: 0, lastReviewed: due };
}

describe("pickNextCard", () => {
	it("follows repertoire order instead of jumping to the shortest branch", () => {
		const mainline = card({ id: "mainline", line: ["e4", "e5", "Nf3", "Nc6"], order: 0 });
		const variation = card({ id: "variation", line: ["e4", "c5"], order: 1 });

		expect(pickNextCard({ ...options, cards: [variation, mainline] })?.position.id).toBe(
			"mainline"
		);
	});

	it("rotates four reviewed variations instead of repeating the first one", () => {
		const cards = ["A", "B", "C", "D"].map((id, order) => card({ id, line: [id], order }));
		const progressById = new Map(
			cards.map((candidate, index) => [
				candidate.position.id,
				progress(`2025-12-0${index + 1}`),
			])
		);
		const read = () =>
			pickNextCard({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				force: false,
				now,
			});

		for (const id of ["A", "B", "C", "D"]) {
			const selected = read();
			expect(selected?.position.id).toBe(id);
			progressById.set(
				id,
				reviewCard({ progress: progressById.get(id), result: "recalled", now })
			);
		}
	});
});

describe("getQueueStats", () => {
	it("separates new, learning and due review cards", () => {
		const cards = [
			card({ id: "fresh", line: ["e4"], order: 0 }),
			card({ id: "learning", line: ["d4"], order: 1 }),
			card({ id: "review", line: ["c4"], order: 2 }),
		];
		const progressById = new Map<string, CardProgress>([
			["learning", reviewCard({ result: "guided", now })],
			["review", reviewCard({ result: "recalled", now })],
		]);
		const read = (date: Date) =>
			getQueueStats({
				cards,
				progressFor: (candidate) => progressById.get(candidate.position.id),
				now: date,
			});

		expect(read(now)).toEqual({
			new: 1,
			learning: 1,
			dueReview: 0,
			recalledPercent: 33,
		});
		expect(read(new Date(now.getTime() + 24 * 60 * 60_000)).dueReview).toBe(1);
	});
});

describe("hasDueCards", () => {
	it("detects cards that are already due right now, not only future ones", () => {
		const cards = [card({ id: "failed", line: ["e4"], order: 0 })];
		const failed = reviewCard({ result: "failed", now });
		const progressFor = () => failed;

		expect(hasDueCards({ cards, progressFor, now: new Date(now.getTime() + 1000) })).toBe(true);
		expect(hasDueCards({ cards, progressFor, now: new Date(now.getTime() - 1000) })).toBe(
			false
		);
	});
});
