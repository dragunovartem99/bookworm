import { onScopeDispose } from "vue";
import type { Ref } from "vue";

// Syncs when the tab becomes visible again or network comes back online, so a
// second device does not need manual reloads after waking from sleep.
export function useSyncWake(signedIn: Ref<boolean>, onWake: () => void): void {
	const handler = () => {
		if (document.visibilityState === "visible" && signedIn.value) onWake();
	};
	document.addEventListener("visibilitychange", handler);
	window.addEventListener("online", handler);
	onScopeDispose(() => {
		document.removeEventListener("visibilitychange", handler);
		window.removeEventListener("online", handler);
	});
}
