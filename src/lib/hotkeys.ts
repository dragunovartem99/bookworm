export type HotkeyAction = "primary" | "reveal" | "branches" | "maia" | "back";

// Physical `code` keys are used so shortcuts work on both Russian and English layouts.
export type HotkeyContext = {
	editableTarget: boolean;
	overlayOpen: boolean;
	primary: boolean;
	reveal: boolean;
	branches: boolean;
	maia: boolean;
	back: boolean;
};

export type HotkeyEvent = {
	code: string;
	key?: string;
	defaultPrevented: boolean;
	repeat: boolean;
	ctrlKey: boolean;
	metaKey: boolean;
	altKey: boolean;
};

export function hotkeyTargetFlags(target: EventTarget | null): {
	editableTarget: boolean;
} {
	const el = target as {
		tagName?: string;
		isContentEditable?: boolean;
		closest?: (selector: string) => unknown;
	} | null;
	if (!el) return { editableTarget: false };

	const tag = el.tagName?.toLowerCase() ?? "";
	const inputType = tag === "input" ? (el as { type?: string }).type?.toLowerCase() : undefined;
	// Selects and sliders keep focus after use, but only use arrows/selection,
	// so trainer letter hotkeys should keep working without clicking empty space.
	const isTextInput =
		tag === "textarea" ||
		(tag === "input" && inputType !== "range") ||
		Boolean(el.closest?.("textarea")) ||
		Boolean(el.closest?.('input:not([type="range"])'));
	const editableTarget = Boolean(el.isContentEditable) || isTextInput;

	return { editableTarget };
}

// `event.code` is the physical key position (KeyF stays KeyF on RU, EN, DE, etc.),
// so matching by `code` works universally across keyboard layouts.
// Letter keys on the left hand avoid interfering with native Space/Enter activation of focused controls.
const ACTION_BY_CODE: Record<string, HotkeyAction> = {
	KeyF: "primary",
	KeyH: "reveal",
	KeyB: "branches",
	KeyG: "maia",
	Escape: "back",
};

export function hotkeyActionFor({
	event,
	context,
}: {
	event: HotkeyEvent;
	context: HotkeyContext;
}): HotkeyAction | null {
	if (event.defaultPrevented || event.repeat) return null;
	if (event.ctrlKey || event.metaKey || event.altKey) return null;
	if (context.editableTarget || context.overlayOpen) return null;

	const action = ACTION_BY_CODE[event.code];
	if (!action) return null;
	return context[action] ? action : null;
}
