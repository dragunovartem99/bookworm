import { describe, expect, it, vi } from "vitest";

import { hotkeyTargetFlags } from "./hotkeys";

describe("hotkeyTargetFlags", () => {
	it("returns false for missing target", () => {
		expect(hotkeyTargetFlags(null)).toEqual({
			editableTarget: false,
		});
	});

	it("detects inputs and contenteditable as editable targets", () => {
		const input = { tagName: "INPUT", closest: () => null };
		expect(hotkeyTargetFlags(input as unknown as EventTarget)).toEqual({
			editableTarget: true,
		});
	});

	it("detects editable ancestors via closest and ignores buttons", () => {
		const closest = vi.fn<() => unknown>().mockReturnValueOnce({}).mockReturnValueOnce(null);
		const child = { tagName: "SPAN", closest };
		expect(hotkeyTargetFlags(child as unknown as EventTarget)).toEqual({
			editableTarget: true,
		});

		const buttonClosest = vi.fn<() => unknown>().mockReturnValue(null);
		const button = { tagName: "BUTTON", closest: buttonClosest };
		expect(hotkeyTargetFlags(button as unknown as EventTarget)).toEqual({
			editableTarget: false,
		});
	});

	it("does not block hotkeys on focused selects and range sliders", () => {
		const select = { tagName: "SELECT", closest: () => null };
		expect(hotkeyTargetFlags(select as unknown as EventTarget)).toEqual({
			editableTarget: false,
		});

		const range = { tagName: "INPUT", type: "range", closest: () => null };
		expect(hotkeyTargetFlags(range as unknown as EventTarget)).toEqual({
			editableTarget: false,
		});
	});
});
