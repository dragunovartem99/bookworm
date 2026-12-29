import { describe, expect, it } from "vitest";

import type { HotkeyContext, HotkeyEvent } from "./hotkeys";
import { hotkeyActionFor } from "./hotkeys";

function makeEvent(partial: Partial<HotkeyEvent> = {}): HotkeyEvent {
	return {
		code: "KeyF",
		defaultPrevented: false,
		repeat: false,
		ctrlKey: false,
		metaKey: false,
		altKey: false,
		...partial,
	};
}

function makeContext(partial: Partial<HotkeyContext> = {}): HotkeyContext {
	return {
		editableTarget: false,
		overlayOpen: false,
		primary: true,
		reveal: true,
		branches: true,
		maia: true,
		back: true,
		...partial,
	};
}

describe("hotkeyActionFor", () => {
	it.each([
		["KeyF", "primary"],
		["KeyH", "reveal"],
		["KeyB", "branches"],
		["KeyR", "maia"],
		["Escape", "back"],
	])("maps %s to %s", (code, action) => {
		expect(hotkeyActionFor({ event: makeEvent({ code }), context: makeContext() })).toBe(
			action
		);
	});

	it("matches physical codes even when the layout produces Cyrillic characters", () => {
		for (const [code, key, action] of [
			["KeyH", "р", "reveal"],
			["KeyB", "и", "branches"],
			["KeyF", "а", "primary"],
			["KeyR", "к", "maia"],
		] as const) {
			expect(
				hotkeyActionFor({ event: makeEvent({ code, key }), context: makeContext() })
			).toBe(action);
		}
	});

	it("only fires actions that are currently available", () => {
		const context = makeContext({
			primary: false,
			reveal: false,
			branches: false,
			maia: false,
			back: false,
		});
		for (const code of ["KeyF", "KeyH", "KeyB", "KeyR", "Escape"]) {
			expect(hotkeyActionFor({ event: makeEvent({ code }), context })).toBeNull();
		}
	});
});

describe("hotkeyActionFor guards", () => {
	it("ignores modified, repeated and already handled keys", () => {
		const flags = [
			{ defaultPrevented: true },
			{ repeat: true },
			{ ctrlKey: true },
			{ metaKey: true },
			{ altKey: true },
		];
		for (const flag of flags) {
			expect(hotkeyActionFor({ event: makeEvent(flag), context: makeContext() })).toBeNull();
		}
	});

	it("never intercepts native Space and Enter activation", () => {
		for (const code of ["Space", "Enter"]) {
			expect(
				hotkeyActionFor({ event: makeEvent({ code }), context: makeContext() })
			).toBeNull();
		}
	});

	it("stays out of inputs and open overlays", () => {
		const cases = [makeContext({ editableTarget: true }), makeContext({ overlayOpen: true })];
		for (const context of cases) {
			expect(hotkeyActionFor({ event: makeEvent({ code: "Escape" }), context })).toBeNull();
		}
		expect(
			hotkeyActionFor({ event: makeEvent({ code: "KeyQ" }), context: makeContext() })
		).toBeNull();
	});
});
