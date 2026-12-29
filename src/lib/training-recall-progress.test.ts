import assert from "node:assert/strict";

import { describe, expect, it } from "vitest";

import { moveProgressKey } from "./card-path";
import { reviewLocalCard } from "./local-edits";
import { emptyOutbox } from "./outbox";
import { getQueueStats } from "./queue";
import { chapterCards, chapterPositions, parseStudy } from "./repertoire";
import { resolveTrainingMove } from "./training-move";
import type { PersistedState, RepertoireMove, ReviewResult, TrainingPosition } from "./types";

const pgn = `[Event "Study"]
[ChapterURL "https://lichess.org/study/abcd1234/efgh5678"]
[ChapterName "Italian"]
[Result "*"]

1. e4 e5 (1... c5 2. Nf3) 2. Nf3 *`;

function createSession() {
	const study = parseStudy({ id: "abcd1234", url: "", pgn });
	const chapter = study.chapters[0]!;
	let state: PersistedState = {
		version: 4,
		studies: [],
		progress: {},
		preferences: { color: "white", chapterId: chapter.id },
	};
	let outbox = emptyOutbox();
	const keyFor = (m: RepertoireMove) =>
		moveProgressKey({ studyId: study.id, chapter, color: "white", moveId: m.id });

	return {
		chapter,
		progressFor: (m: RepertoireMove) => state.progress[keyFor(m)],
		play(m: RepertoireMove, result: ReviewResult, now: Date) {
			const next = reviewLocalCard({ state, outbox, key: keyFor(m), result, now });
			state = next.state;
			outbox = next.outbox;
		},
		points: () => state.stats?.totalPoints ?? 0,
	};
}

function playFromMemory(
	session: ReturnType<typeof createSession>,
	position: TrainingPosition,
	now: Date
) {
	const result = resolveTrainingMove({
		position,
		from: position.moves[0]!.from,
		to: position.moves[0]!.to,
		hadMistake: false,
		isMoveNew: (m) => !session.progressFor(m),
		eligibleMoves: (pos) => pos.moves,
	});
	assert.ok(result.kind === "continue");
	session.play(result.move, result.review, now);
}

describe("unaided learning recall progress", () => {
	it("advances points and recalledPercent together on unaided moves before 10 minutes", () => {
		const session = createSession();
		const color = "white" as const;
		const cards = chapterCards({ chapter: session.chapter, color });
		const positions = chapterPositions({ chapter: session.chapter, color });
		const now = new Date("2026-01-01T00:00:00.000Z");
		const earlyAt = new Date(now.getTime() + 60_000);
		const statsAt = (at: Date) =>
			getQueueStats({ cards, progressFor: (c) => session.progressFor(c.move), now: at });

		for (const c of cards) session.play(c.move, "guided", now);
		expect(statsAt(now)).toMatchObject({ new: 0, learning: 3, recalledPercent: 0 });
		expect(session.points()).toBe(0);

		// One minute later both lines are replayed from memory without arrows.
		for (const position of positions) playFromMemory(session, position, earlyAt);
		expect(session.points()).toBe(30);
		expect(statsAt(earlyAt)).toMatchObject({ learning: 0, recalledPercent: 100 });
	});
});
