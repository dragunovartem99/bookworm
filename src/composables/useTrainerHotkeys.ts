import { computed, onScopeDispose } from "vue";

import type { HotkeyAction } from "../lib/hotkeys";
import { hotkeyActionFor, hotkeyTargetFlags } from "../lib/hotkeys";

type BoolSource = { readonly value: boolean };

type TrainerHotkeyOptions = {
	freePlay: {
		isSetup: BoolSource;
		begin: () => void;
		restart: () => void;
		stop: () => void;
	};
	freePlayActive: BoolSource;
	training: {
		status: { readonly value: string };
		board: { canMove: BoolSource; isFork: BoolSource };
		actions: { toggleBranches: () => void; revealMove: () => void };
	};
	summary: {
		summaryPrimaryLabel: { readonly value: string };
		summaryPrimaryAction: () => void;
	};
	startFreePlay: () => void;
};

export function useTrainerHotkeys(options: TrainerHotkeyOptions) {
	const { freePlay, freePlayActive, training, summary } = options;
	const { status, board, actions } = training;
	const hasSummaryPrimary = computed(() => Boolean(summary.summaryPrimaryLabel.value));
	const context = computed(() => ({
		primary: freePlayActive.value ? freePlay.isSetup.value : hasSummaryPrimary.value,
		reveal:
			!freePlayActive.value &&
			board.canMove.value &&
			!board.isFork.value &&
			status.value !== "learn",
		branches: !freePlayActive.value && board.canMove.value && board.isFork.value,
		freePlay: !freePlayActive.value && hasSummaryPrimary.value,
		restart: freePlayActive.value,
		back: freePlayActive.value,
	}));
	const handlers: Record<HotkeyAction, () => void> = {
		primary: () => {
			if (freePlayActive.value) freePlay.begin();
			else summary.summaryPrimaryAction();
		},
		reveal: actions.revealMove,
		branches: actions.toggleBranches,
		freePlay: options.startFreePlay,
		restart: freePlay.restart,
		back: freePlay.stop,
	};

	function onKeydown(event: KeyboardEvent) {
		if (typeof document === "undefined") return;
		const flags = hotkeyTargetFlags(event.target);
		const overlayOpen =
			typeof document.querySelector === "function" &&
			Boolean(document.querySelector('[role="dialog"], [aria-modal="true"], [role="menu"]'));
		const action = hotkeyActionFor({
			event,
			context: { ...context.value, ...flags, overlayOpen },
		});

		if (!action) return;
		event.preventDefault();
		handlers[action]();
	}

	document.addEventListener("keydown", onKeydown);
	onScopeDispose(() => document.removeEventListener("keydown", onKeydown));
}
