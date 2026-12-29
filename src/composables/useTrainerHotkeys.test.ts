import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

import { useTrainerHotkeys } from "./useTrainerHotkeys";

function press(doc: EventTarget, code: string, key = code): boolean {
	const event = new Event("keydown", { cancelable: true });
	Object.defineProperties(event, {
		code: { value: code },
		key: { value: key },
	});
	doc.dispatchEvent(event);
	return event.defaultPrevented;
}

function setup() {
	const freePlayActive = ref(false);
	const isSetup = ref(false);
	const canMove = ref(true);
	const isFork = ref(true);
	const actions = {
		begin: vi.fn<() => void>(),
		restart: vi.fn<() => void>(),
		stop: vi.fn<() => void>(),
		toggleBranches: vi.fn<() => void>(),
		revealMove: vi.fn<() => void>(),
		summaryPrimaryAction: vi.fn<() => void>(),
		startFreePlay: vi.fn<() => void>(),
	};
	const scope = effectScope();
	scope.run(() =>
		useTrainerHotkeys({
			freePlay: {
				isSetup,
				begin: actions.begin,
				restart: actions.restart,
				stop: actions.stop,
			},
			freePlayActive,
			training: {
				status: ref("review"),
				board: { canMove, isFork },
				actions: {
					toggleBranches: actions.toggleBranches,
					revealMove: actions.revealMove,
				},
			},
			summary: {
				summaryPrimaryLabel: ref("Continue"),
				summaryPrimaryAction: actions.summaryPrimaryAction,
			},
			startFreePlay: actions.startFreePlay,
		})
	);

	return { scope, freePlayActive, isSetup, canMove, isFork, actions };
}

let doc: EventTarget;

beforeEach(() => {
	doc = new EventTarget();
	vi.stubGlobal("document", doc);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useTrainerHotkeys", () => {
	it("triggers summary continue on Enter and stops listening after dispose", () => {
		const { scope, actions } = setup();

		expect(press(doc, "Space", " ")).toBe(true);
		expect(actions.summaryPrimaryAction).toHaveBeenCalledTimes(1);
		expect(press(doc, "Enter")).toBe(true);
		expect(actions.summaryPrimaryAction).toHaveBeenCalledTimes(2);

		scope.stop();
		expect(press(doc, "Space", " ")).toBe(false);
	});

	it("wires branches toggle and reveal according to board state", () => {
		const { scope, isFork, canMove, actions } = setup();

		expect(press(doc, "KeyB")).toBe(true);
		expect(actions.toggleBranches).toHaveBeenCalledTimes(1);
		expect(press(doc, "KeyH")).toBe(false);

		isFork.value = false;
		expect(press(doc, "KeyH")).toBe(true);
		expect(actions.revealMove).toHaveBeenCalledTimes(1);

		canMove.value = false;
		expect(press(doc, "KeyH")).toBe(false);
		scope.stop();
	});

	it("wires free play start, restart and back to training", () => {
		const { scope, freePlayActive, isSetup, actions } = setup();
		freePlayActive.value = true;
		isSetup.value = true;

		expect(press(doc, "Enter")).toBe(true);
		expect(actions.begin).toHaveBeenCalledTimes(1);

		expect(press(doc, "KeyR")).toBe(true);
		expect(actions.restart).toHaveBeenCalledTimes(1);

		expect(press(doc, "Escape")).toBe(true);
		expect(actions.stop).toHaveBeenCalledTimes(1);
		scope.stop();
	});
});
