import { computed, nextTick, ref, watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { legalDests } from "../lib/repertoire";
import { buildTrace, traceLabel } from "../lib/trace";
import type { Chapter, HintArrow, RepertoireMove, TrainingPosition } from "../lib/types";

export function useTrainingBoard({
	currentChapter,
	currentPosition,
	status,
	isMoveNew,
	needsReview,
	eligibleMoves,
	targetMove,
}: {
	currentChapter: ComputedRef<Chapter | undefined>;
	currentPosition: Ref<TrainingPosition | null>;
	status: Ref<string>;
	isMoveNew: (move: RepertoireMove) => boolean;
	needsReview: (move: RepertoireMove) => boolean;
	eligibleMoves: (position: TrainingPosition) => RepertoireMove[];
	targetMove?: ComputedRef<RepertoireMove | undefined>;
}) {
	const branchesVisible = ref(false);
	const canMove = computed(
		() =>
			Boolean(currentPosition.value) &&
			(status.value === "learn" || status.value === "ready" || status.value === "wrong")
	);
	const isFork = computed(() => (currentPosition.value?.moves.length ?? 0) > 1);
	const boardDests = computed(() =>
		canMove.value && currentPosition.value
			? legalDests(currentPosition.value.fen)
			: new Map<string, string[]>()
	);
	const boardFen = computed(() => currentPosition.value?.fen ?? currentChapter.value?.fen ?? "");
	const lastMove = computed(() => currentPosition.value?.path.at(-1) ?? null);
	const traceMoves = computed(() =>
		buildTrace({
			chapterFen: currentChapter.value?.fen ?? "",
			position: currentPosition.value ?? undefined,
		})
	);
	const currentLineLabel = computed(() => {
		const last = traceMoves.value.at(-1);
		return last ? traceLabel(last) : i18n.global.t("board.start");
	});
	const branchLabel = computed(() => {
		const level = currentPosition.value?.branchLevel ?? 0;
		return level === 0
			? i18n.global.t("board.mainLine")
			: i18n.global.t("board.branch", { level });
	});
	const currentComment = computed(() => currentPosition.value?.path.at(-1)?.comment);
	const traceElement = ref<HTMLElement>();

	function arrowFor(move: RepertoireMove): HintArrow {
		const arrowStatus = isMoveNew(move) ? "new" : needsReview(move) ? "review" : "learned";
		return { move, status: arrowStatus };
	}

	const hintArrows = computed(() => {
		const position = currentPosition.value;
		if (!position || !canMove.value) return [];

		if (isFork.value && branchesVisible.value) {
			return position.moves.map((move) => arrowFor(move));
		}
		if (status.value === "learn") {
			return position.moves.filter((move) => isMoveNew(move)).map((move) => arrowFor(move));
		}
		if (status.value === "wrong") {
			const target = targetMove?.value ?? eligibleMoves(position)[0];
			return target ? [arrowFor(target)] : [];
		}

		return [];
	});

	watch(
		() => currentPosition.value?.id,
		() => (branchesVisible.value = false)
	);
	watch([() => currentPosition.value?.id, status], async () => {
		await nextTick();
		if (traceElement.value) traceElement.value.scrollTop = traceElement.value.scrollHeight;
	});

	return {
		canMove,
		isFork,
		branchesVisible,
		toggleBranches: () => (branchesVisible.value = !branchesVisible.value),
		boardDests,
		boardFen,
		lastMove,
		traceMoves,
		currentLineLabel,
		branchLabel,
		currentComment,
		traceElement,
		hintArrows,
	};
}
