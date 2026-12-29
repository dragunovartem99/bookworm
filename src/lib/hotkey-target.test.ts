import { describe, expect, it, vi } from "vitest";

import { hotkeyTargetFlags } from "./hotkeys";

describe("hotkeyTargetFlags", () => {
	it("returns false flags for missing target", () => {
		expect(hotkeyTargetFlags(null)).toEqual({
			editableTarget: false,
			buttonTarget: false,
		});
	});

	it("detects inputs and contenteditable as editable targets", () => {
		const input = { tagName: "INPUT", closest: () => null };
		expect(hotkeyTargetFlags(input as unknown as EventTarget)).toEqual({
			editableTarget: true,
			buttonTarget: false,
		});
	});

	it("detects button ancestors via closest", () => {
		const closest = vi.fn<() => unknown>().mockReturnValueOnce(null).mockReturnValueOnce({});
		const button = { tagName: "SPAN", closest };
		expect(hotkeyTargetFlags(button as unknown as EventTarget)).toEqual({
			editableTarget: false,
			buttonTarget: true,
		});
	});
});
