import { describe, expect, it } from "vitest";

import type { HotkeyContext, HotkeyEvent } from "./hotkeys";
import { hotkeyActionFor } from "./hotkeys";

function makeEvent(partial: Partial<HotkeyEvent> = {}): HotkeyEvent {
	return {
		code: "Enter",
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
		buttonTarget: false,
		overlayOpen: false,
		primary: true,
		reveal: true,
		branches: true,
		freePlay: true,
		restart: true,
		back: true,
		...partial,
	};
}

describe("hotkeyActionFor", () => {
	it.each([
		["Enter", "primary"],
		["Space", "primary"],
		["KeyH", "reveal"],
		["KeyB", "branches"],
		["KeyF", "freePlay"],
		["KeyR", "restart"],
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
			["KeyF", "а", "freePlay"],
			["KeyR", "к", "restart"],
			["Space", " ", "primary"],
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
			freePlay: false,
			restart: false,
			back: false,
		});
		for (const code of ["Enter", "KeyH", "KeyB", "KeyF", "KeyR", "Escape"]) {
			expect(hotkeyActionFor({ event: makeEvent({ code }), context })).toBeNull();
		}
	});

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

	it("stays out of inputs, buttons on Enter and open overlays", () => {
		const cases = [makeContext({ editableTarget: true }), makeContext({ overlayOpen: true })];
		for (const context of cases) {
			expect(hotkeyActionFor({ event: makeEvent({ code: "Escape" }), context })).toBeNull();
		}
		expect(
			hotkeyActionFor({
				event: makeEvent({ code: "Enter" }),
				context: makeContext({ buttonTarget: true }),
			})
		).toBeNull();
		expect(
			hotkeyActionFor({ event: makeEvent({ code: "KeyQ" }), context: makeContext() })
		).toBeNull();
	});
});
