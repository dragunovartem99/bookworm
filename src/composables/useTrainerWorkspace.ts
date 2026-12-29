import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import { toFigurines } from "../lib/notation";
import { useContinuation } from "./useContinuation";
import { useStudy } from "./useStudy";
import { useTrainerSession } from "./useTrainerSession";

export function useTrainerWorkspace() {
	const studyStore = useStudy();
	const { study, activeStudyId, selectedChapterId, selectedColor, state, currentChapter } =
		studyStore;
	const training = useTrainerSession({ state, study, currentChapter, selectedColor });
	const {
		freePlay,
		freePlayActive,
		board: continuationBoard,
		onBoardMove,
		onBoardPremove,
		onBoardPremoveCancel,
		startFreePlay,
	} = useContinuation({
		studyId: activeStudyId,
		chapterId: selectedChapterId,
		selectedColor,
		position: training.currentPosition,
		trainingBoard: training.continuationBoard,
		resetKey: training.resetKey,
		onTrainingMove: training.playMove,
	});
	const { t } = useI18n();
	const baseUrl = import.meta.env.BASE_URL;
	const importInput = ref<HTMLInputElement>();

	watch([freePlayActive, () => freePlay.moves.value.length], async () => {
		if (!freePlayActive.value) return;
		await nextTick();
		if (training.traceElement.value)
			training.traceElement.value.scrollTop = training.traceElement.value.scrollHeight;
	});

	function openImport() {
		studyStore.showImport.value = true;
		void nextTick(() => importInput.value?.focus());
	}

	function closeImport() {
		studyStore.showImport.value = false;
		studyStore.error.value = "";
	}

	function handleResetChapter() {
		if (!studyStore.resetChapterProgress()) return;
		freePlay.stop();
		training.restartTraining();
	}

	function handleResetStudy() {
		if (!studyStore.resetStudyProgress()) return;
		freePlay.stop();
		training.restartTraining();
	}

	return {
		...studyStore,
		freePlay,
		freePlayActive,
		continuationBoard,
		onBoardMove,
		onBoardPremove,
		onBoardPremoveCancel,
		startFreePlay,
		queueStats: training.queueStats,
		cardIsReview: training.cardIsReview,
		reviewDueNow: training.reviewDueNow,
		reviewScheduleText: computed(() => {
			if (training.reviewDueNow.value) return t("training.reviewDueNow");
			if (training.upcomingReviewText.value)
				return t("training.nextReview", { time: training.upcomingReviewText.value });
			return "";
		}),
		sessionReviews: training.sessionReviews,
		status: training.status,
		statusText: computed(() =>
			t(training.statusMessage.value.key, training.statusMessage.value.params ?? {})
		),
		canMove: training.canMove,
		isFork: training.isFork,
		branchesVisible: training.branchesVisible,
		toggleBranches: training.toggleBranches,
		traceMoves: training.traceMoves,
		currentLineLabel: training.currentLineLabel,
		branchLabel: training.branchLabel,
		currentComment: training.currentComment,
		traceElement: training.traceElement,
		revealMove: training.revealMove,
		nextCard: training.nextCard,
		practiceAnyway: training.practiceAnyway,
		openImport,
		closeImport,
		handleResetChapter,
		handleResetStudy,
		baseUrl,
		importInput,
		toFigurines,
	};
}
