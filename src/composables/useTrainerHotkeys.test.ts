import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

import { useTrainerHotkeys } from "./useTrainerHotkeys";

function press(doc: EventTarget, code: string, key = code): boolean {
	const event = new Event("keydown", { cancelable: true });
	Object.defineProperties(event, { code: { value: code }, key: { value: key } });
	doc.dispatchEvent(event);
	return event.defaultPrevented;
}

const fn = () => vi.fn<() => void>();

function setup() {
	const freePlayActive = ref(false);
	const isSetup = ref(false);
	const canMove = ref(true);
	const isFork = ref(true);
	const actions = {
		begin: fn(),
		restart: fn(),
		stop: fn(),
		toggleBranches: fn(),
		revealMove: fn(),
		summaryPrimaryAction: fn(),
		startFreePlay: fn(),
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
				currentPosition: ref({}),
				board: { canMove, isFork },
				actions: { toggleBranches: actions.toggleBranches, revealMove: actions.revealMove },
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
	it("uses F for summary continue, leaves Space/Enter native and stops after dispose", () => {
		const { scope, actions } = setup();
		expect(press(doc, "Space", " ")).toBe(false);
		expect(press(doc, "Enter")).toBe(false);
		expect(press(doc, "KeyF", "f")).toBe(true);
		expect(actions.summaryPrimaryAction).toHaveBeenCalledTimes(1);
		scope.stop();
		expect(press(doc, "KeyF", "f")).toBe(false);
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
});
