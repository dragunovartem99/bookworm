import { computed, nextTick, ref, watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { replyProgress } from "../lib/position-prompt";
import { legalDests } from "../lib/repertoire";
import { buildTrace, traceLabel } from "../lib/trace";
import type { Chapter, RepertoireMove, TrainingPosition } from "../lib/types";

export function useTrainingBoard({
	currentChapter,
	currentPosition,
	displayFen,
	status,
	isMoveNew,
	eligibleMoves,
	recentMove,
}: {
	currentChapter: ComputedRef<Chapter | undefined>;
	currentPosition: Ref<TrainingPosition | null>;
	displayFen: Ref<string | null>;
	status: Ref<string>;
	isMoveNew: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
	recentMove: (position: TrainingPosition) => RepertoireMove | undefined;
}) {
	const canMove = computed(
		() =>
			Boolean(currentPosition.value) &&
			(status.value === "learn" || status.value === "ready" || status.value === "wrong")
	);
	const boardDests = computed(() =>
		canMove.value && currentPosition.value
			? legalDests(currentPosition.value.fen)
			: new Map<string, string[]>()
	);
	const boardFen = computed(() => displayFen.value ?? currentChapter.value?.fen ?? "");
	const traceMoves = computed(() =>
		buildTrace({
			chapterFen: currentChapter.value?.fen ?? "",
			position: currentPosition.value ?? undefined,
		})
	);
	const currentLineLabel = computed(() => {
		const last = traceMoves.value.at(-1);
		return last ? traceLabel(last) : "Start";
	});
	const branchLabel = computed(() => {
		const level = currentPosition.value?.branchLevel ?? 0;
		return level === 0 ? "Main line" : `Branch ${level}`;
	});
	const currentComment = computed(() => currentPosition.value?.path.at(-1)?.comment);
	const traceElement = ref<HTMLElement>();

	watch([() => currentPosition.value?.id, status], async () => {
		await nextTick();
		if (traceElement.value) traceElement.value.scrollTop = traceElement.value.scrollHeight;
	});
	const hintMoves = computed(() => {
		if (status.value === "wrong" || status.value === "learn")
			return eligibleMoves(currentPosition.value!);
		return [];
	});
	const replyDetail = computed(() => {
		const position = currentPosition.value;
		if (!position || !canMove.value) return "";
		const newCount = position.moves.filter((move) => isMoveNew(move)).length;
		return replyProgress({ position, newCount, lastPlayed: recentMove(position) });
	});
	return {
		canMove,
		boardDests,
		boardFen,
		traceMoves,
		currentLineLabel,
		branchLabel,
		currentComment,
		traceElement,
		hintMoves,
		replyDetail,
	};
}
