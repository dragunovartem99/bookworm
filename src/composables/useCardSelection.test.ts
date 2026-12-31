import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";

import { PATH_START_HOLD_MS, PATH_STEP_MS } from "../lib/opponent";
import { parseStudy, positionAtPath } from "../lib/repertoire";
import type { TrainingCard } from "../lib/types";
import { createTrainingSessionState } from "./createTrainingSessionState";
import { useCardSelection } from "./useCardSelection";

const chapter = parseStudy({ id: "s", url: "", pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 *" }).chapters[0]!;
const position = positionAtPath({ chapter, path: ["0", "0.0", "0.0.0"] })!;
const card: TrainingCard = { position, move: position.moves[0]!, order: 0 };

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", { setTimeout, clearTimeout });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function setup() {
	const session = createTrainingSessionState();
	let token = 0;
	const selection = useCardSelection({
		session,
		cards: computed(() => [card]),
		currentChapter: computed(() => chapter),
		nextCard: () => card,
		isMoveNew: () => false,
		getToken: () => token,
		invalidate: () => (token += 1),
	});
	return { ...selection, session, getToken: () => token, invalidate: () => (token += 1) };
}

describe("useCardSelection path walk", () => {
	it("animates exact path positions and lands on the target card prompt", async () => {
		const { chooseNextCard, session } = setup();
		chooseNextCard(false);

		expect(session.status.value).toBe("opponent");
		expect(session.statusMessage.value.key).toBe("training.prompt.walkingPath");
		expect(session.animationDuration.value).toBe(PATH_STEP_MS);
		await vi.advanceTimersByTimeAsync(PATH_START_HOLD_MS);
		expect(session.currentPosition.value?.path.at(-1)?.san).toBe("e4");
		await vi.advanceTimersByTimeAsync(PATH_STEP_MS);
		expect(session.currentPosition.value?.path.at(-1)?.san).toBe("e5");
		expect(session.animationDuration.value).toBe(PATH_STEP_MS);

		// Last step applies with standard 180ms animation and settles before ready.
		await vi.advanceTimersByTimeAsync(PATH_STEP_MS);
		expect(session.currentPosition.value?.fen).toBe(card.position.fen);
		expect(session.animationDuration.value).toBe(180);
		expect(session.status.value).toBe("opponent");

		await vi.advanceTimersByTimeAsync(300);
		expect(session.targetMoveId.value).toBe(card.move.id);
		expect(session.status.value).toBe("ready");
	});

	it("stops walk immediately when token is invalidated and bumps token on finish", async () => {
		const first = setup();
		const initialToken = first.getToken();
		first.chooseNextCard(false);
		await vi.advanceTimersByTimeAsync(1000);
		expect(first.getToken()).toBeGreaterThan(initialToken);

		const { chooseNextCard, session, invalidate } = setup();
		chooseNextCard(false);
		await vi.advanceTimersByTimeAsync(150);
		const stoppedAt = session.currentPosition.value;
		invalidate();
		await vi.advanceTimersByTimeAsync(1000);

		expect(session.currentPosition.value).toBe(stoppedAt);
		expect(session.targetMoveId.value).toBeUndefined();
		expect(session.animationDuration.value).toBe(180);
	});
});
