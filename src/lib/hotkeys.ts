export type HotkeyAction = "primary" | "reveal" | "branches" | "freePlay" | "restart" | "back";

// Physical `code` keys are used so shortcuts work on both Russian and English layouts.
export type HotkeyContext = {
	editableTarget: boolean;
	buttonTarget: boolean;
	overlayOpen: boolean;
	primary: boolean;
	reveal: boolean;
	branches: boolean;
	freePlay: boolean;
	restart: boolean;
	back: boolean;
};

export type HotkeyEvent = {
	code: string;
	defaultPrevented: boolean;
	repeat: boolean;
	ctrlKey: boolean;
	metaKey: boolean;
	altKey: boolean;
};

export function hotkeyTargetFlags(target: EventTarget | null): {
	editableTarget: boolean;
	buttonTarget: boolean;
} {
	const el = target as {
		tagName?: string;
		isContentEditable?: boolean;
		closest?: (selector: string) => unknown;
	} | null;
	if (!el) return { editableTarget: false, buttonTarget: false };

	const tag = el.tagName?.toLowerCase() ?? "";
	const editableTarget =
		Boolean(el.isContentEditable) ||
		["input", "textarea", "select"].includes(tag) ||
		Boolean(el.closest?.("input, textarea, select"));
	const buttonTarget = Boolean(
		el.closest?.('button, a, [role="button"], [role="menuitem"], summary')
	);

	return { editableTarget, buttonTarget };
}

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

	switch (event.code) {
		case "Enter":
			// Let focused buttons/links handle Enter natively instead of firing twice.
			return !context.buttonTarget && context.primary ? "primary" : null;
		case "KeyH":
			return context.reveal ? "reveal" : null;
		case "KeyB":
			return context.branches ? "branches" : null;
		case "KeyF":
			return context.freePlay ? "freePlay" : null;
		case "KeyR":
			return context.restart ? "restart" : null;
		case "Escape":
			return context.back ? "back" : null;
		default:
			return null;
	}
}
