const PICKER_INTENT_KEY = "bookworm:open-study-picker";

export function markPickerIntent(): void {
	try {
		sessionStorage.setItem(PICKER_INTENT_KEY, "1");
	} catch {
		// Ignore unavailable sessionStorage.
	}
}

export function consumePickerIntent(): boolean {
	try {
		const value = sessionStorage.getItem(PICKER_INTENT_KEY) === "1";
		sessionStorage.removeItem(PICKER_INTENT_KEY);
		return value;
	} catch {
		return false;
	}
}
