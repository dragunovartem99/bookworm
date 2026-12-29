import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

import { useTrainerHotkeys } from "./useTrainerHotkeys";

function press(doc: EventTarget, code: string): boolean {
	const event = new Event("keydown", { cancelable: true });
	Object.defineProperties(event, { code: { value: code } });
	doc.dispatchEvent(event);
	return event.defaultPrevented;
}

const fn = () => vi.fn<() => void>();

function setup() {
	const freePlayActive = ref(false);
	const isSetup = ref(false);
	const currentPosition = ref<unknown>({ fen: "fen" });
	const actions = {
		begin: fn(),
		restart: fn(),
		stop: fn(),
		startFreePlay: fn(),
		summaryPrimaryAction: fn(),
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
				status: ref("complete"),
				currentPosition,
				board: { canMove: ref(false), isFork: ref(false) },
				actions: { toggleBranches: fn(), revealMove: fn() },
			},
			summary: {
				summaryPrimaryLabel: ref("Continue"),
				summaryPrimaryAction: actions.summaryPrimaryAction,
			},
			startFreePlay: actions.startFreePlay,
		})
	);
	return { scope, freePlayActive, isSetup, currentPosition, actions };
}

let doc: EventTarget;

beforeEach(() => {
	doc = new EventTarget();
	vi.stubGlobal("document", doc);
});

afterEach(() => vi.unstubAllGlobals());

describe("useTrainerHotkeys G key", () => {
	it("starts Maia from summary only when a position is on the board", () => {
		const { scope, currentPosition, actions } = setup();
		expect(press(doc, "KeyR")).toBe(false);
		currentPosition.value = null;
		expect(press(doc, "KeyG")).toBe(false);
		expect(actions.startFreePlay).not.toHaveBeenCalled();
		currentPosition.value = { fen: "fen" };
		expect(press(doc, "KeyG")).toBe(true);
		expect(actions.startFreePlay).toHaveBeenCalledTimes(1);
		scope.stop();
	});

	it("uses G for Maia start in setup and restart during play, never R", () => {
		const { scope, freePlayActive, isSetup, actions } = setup();
		freePlayActive.value = true;
		isSetup.value = true;
		expect(press(doc, "KeyF")).toBe(false);
		expect(press(doc, "KeyR")).toBe(false);
		expect(press(doc, "KeyG")).toBe(true);
		expect(actions.begin).toHaveBeenCalledTimes(1);
		expect(actions.restart).not.toHaveBeenCalled();
		isSetup.value = false;
		expect(press(doc, "KeyR")).toBe(false);
		expect(press(doc, "KeyG")).toBe(true);
		expect(actions.restart).toHaveBeenCalledTimes(1);
		expect(press(doc, "Escape")).toBe(true);
		expect(actions.stop).toHaveBeenCalledTimes(1);
		scope.stop();
	});
});
