import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { emptyState } from "../lib/storage";
import type { CardProgress, Study } from "../lib/types";
import { commitSyncState, loadStateForUser } from "../lib/user-storage";
import { useProgressReset } from "./useProgressReset";

const study: Study = {
	id: "study001",
	url: "",
	title: "Study",
	importedAt: "2026-01-01",
	chapters: [
		{ id: "chapter1", title: "First", fen: "start", moves: [] },
		{ id: "chapter2", title: "Second", fen: "start", moves: [] },
	],
};
const progress: CardProgress = { due: "2026-01-02", interval: 1, reviews: 1, lapses: 0 };

beforeEach(() => {
	resetUserStorageForTests();
	commitSyncState(null, {
		state: {
			...emptyState(),
			studies: [study],
			progress: {
				"study001:chapter1:white:e2e4": progress,
				"study001:chapter2:white:e2e4": progress,
				"study002:chapter1:white:e2e4": progress,
			},
		},
		outbox: emptyOutbox(),
	});
	vi.stubGlobal("window", { confirm: () => true });
});

afterEach(() => {
	resetUserStorageForTests();
	vi.unstubAllGlobals();
});

describe("progress reset", () => {
	it("resets chapter and study scopes without touching another study", () => {
		const command = useProgressReset({
			study: computed(() => study),
			currentChapter: computed(() => study.chapters[0]),
		});

		expect(command.resetChapterProgress()).toBe(true);
		expect(Object.keys(loadStateForUser(null).progress)).toEqual([
			"study001:chapter2:white:e2e4",
			"study002:chapter1:white:e2e4",
		]);

		expect(command.resetStudyProgress()).toBe(true);
		expect(Object.keys(loadStateForUser(null).progress)).toEqual([
			"study002:chapter1:white:e2e4",
		]);
	});

	it("does not reset progress without confirmation or an active study", () => {
		vi.stubGlobal("window", { confirm: () => false });
		const command = useProgressReset({
			study: computed(() => study),
			currentChapter: computed(() => study.chapters[0]),
		});
		expect(command.resetChapterProgress()).toBe(false);
		expect(command.resetStudyProgress()).toBe(false);

		const empty = useProgressReset({
			study: computed(() => null),
			currentChapter: computed(() => undefined),
		});
		expect(empty.resetChapterProgress()).toBe(false);
		expect(empty.resetStudyProgress()).toBe(false);
	});
});
