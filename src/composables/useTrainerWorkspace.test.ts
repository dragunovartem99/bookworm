import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick } from "vue";

import { resetUserStorageForTests } from "../lib/init-storage";
import { emptyOutbox } from "../lib/outbox";
import { parseStudy } from "../lib/repertoire";
import { emptyState } from "../lib/storage";
import { commitSyncState } from "../lib/user-storage";
import { useTrainerWorkspace } from "./useTrainerWorkspace";

vi.mock("vue-i18n", async (importOriginal) => ({
	...(await importOriginal()),
	useI18n: () => ({ t: (key: string) => key }),
}));

afterEach(() => {
	resetUserStorageForTests();
	vi.unstubAllGlobals();
});

describe("trainer workspace composition", () => {
	it("builds the training workspace and restarts after progress resets", async () => {
		vi.stubGlobal(
			"window",
			Object.assign(new EventTarget(), {
				location: { search: "" },
				confirm: () => true,
				setInterval: () => 1,
				clearInterval: () => {},
			})
		);
		vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
		vi.stubGlobal("sessionStorage", {
			getItem: () => null,
			setItem: () => {},
			removeItem: () => {},
		});
		vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
		resetUserStorageForTests();
		const study = parseStudy({
			id: "study001",
			url: "",
			pgn: "1. e4 e5 *",
			now: new Date(0),
		});
		commitSyncState(null, {
			state: {
				...emptyState(),
				studies: [study],
				activeStudyId: study.id,
				preferences: { color: "white", chapterId: study.chapters[0]!.id },
			},
			outbox: emptyOutbox(),
		});
		const scope = effectScope();
		const workspace = scope.run(() => useTrainerWorkspace())!;

		expect(workspace.training.status.value).toBe("learn");
		expect(workspace.training.queue.stats.value.new).toBe(1);
		workspace.handleResetChapter();
		expect(workspace.training.status.value).toBe("learn");

		workspace.training.board.traceElement.value = {
			scrollTop: 0,
			scrollHeight: 100,
		} as HTMLElement;
		workspace.startFreePlay();
		await nextTick();
		await nextTick();
		expect(workspace.freePlayActive.value).toBe(true);
		expect(workspace.training.board.traceElement.value.scrollTop).toBe(100);

		workspace.freePlay.stop();
		workspace.handleResetStudy();
		expect(workspace.training.status.value).toBe("learn");
		expect(workspace.picker).toBeDefined();
		scope.stop();
	});
});
