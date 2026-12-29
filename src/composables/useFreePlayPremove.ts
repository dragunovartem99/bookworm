import { computed, ref, watch } from "vue";
import type { Ref } from "vue";

import { isPlayersTurn, isPromotionTarget } from "../lib/free-play";
import type { FreePlaySnapshot } from "../lib/free-play-store";
import type { BoardMoveInput } from "../lib/maia/position";
import type { BoardColor } from "../lib/types";

export function useFreePlayPremove({
	snapshot,
	selectedColor,
	playMove,
}: {
	snapshot: FreePlaySnapshot;
	selectedColor: Ref<BoardColor>;
	playMove: (move: BoardMoveInput) => void;
}) {
	const premove = ref<BoardMoveInput | null>(null);
	const canPremove = computed(
		() => snapshot.active && (snapshot.phase === "thinking" || snapshot.phase === "loading")
	);

	function setPremove(move: BoardMoveInput) {
		if (!canPremove.value) return;
		premove.value = move;
	}

	function clearPremove() {
		premove.value = null;
	}

	function consumePremove() {
		const { phase, active } = snapshot;
		if (active && (phase === "thinking" || phase === "loading")) return;

		const queued = premove.value;
		premove.value = null;
		if (!queued || !active || phase !== "playing") return;
		if (!isPlayersTurn(snapshot.fen, selectedColor.value)) return;

		const promotion =
			queued.promotion ??
			(isPromotionTarget({ fen: snapshot.fen, from: queued.from, to: queued.to })
				? "q"
				: undefined);
		playMove({ from: queued.from, to: queued.to, promotion });
	}

	watch([() => snapshot.phase, () => snapshot.active], consumePremove);

	return { canPremove, premove, setPremove, clearPremove };
}
