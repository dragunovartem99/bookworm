import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, effectScope, ref } from "vue";
import type { EffectScope } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { parseStudy } from "../lib/repertoire";
import { emptyState } from "../lib/storage";
import { activeLibraryState, commitSyncState, loadStateForUser } from "../lib/user-storage";
import { useTrainingController } from "./useTrainingController";

let scope: EffectScope | undefined;

beforeEach(() => {
	resetUserStorageForTests();
	vi.stubGlobal("window", { setInterval: () => 1, clearInterval: () => {} });
	vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {} });
});

afterEach(() => {
	scope?.stop();
	scope = undefined;
	resetUserStorageForTests();
	vi.unstubAllGlobals();
});

describe("training controller", () => {
	it("keeps queue, board and actions connected through the grouped API", () => {
		const study = parseStudy({
			id: "controller",
			url: "",
			pgn: "1. e4 e5 2. Nf3 *",
			now: new Date(0),
		});
		const chapter = study.chapters[0]!;
		commitSyncState(null, {
			state: {
				...emptyState(),
				studies: [study],
				activeStudyId: study.id,
				preferences: { color: "white", chapterId: chapter.id },
			},
			outbox: emptyOutbox(),
		});
		scope = effectScope();
		const controller = scope.run(() =>
			useTrainingController({
				state: activeLibraryState,
				study: computed(() => study),
				currentChapter: computed(() => chapter),
				selectedColor: ref("white"),
			})
		)!;

		expect(controller.status.value).toBe("learn");
		expect(controller.queue.stats.value.new).toBe(2);
		expect(controller.board.canMove.value).toBe(true);

		controller.actions.revealMove();

		expect(controller.status.value).toBe("wrong");
		expect(controller.queue.sessionReviews.value).toBe(1);
		expect(Object.keys(loadStateForUser(null).progress)).toHaveLength(1);
	});
});
