import { nextTick, watch } from "vue";

import { toFigurines } from "../lib/notation";
import { useAccountLibrary } from "./useAccountLibrary";
import { useContinuation } from "./useContinuation";
import { useStudy } from "./useStudy";
import { useStudyPicker } from "./useStudyPicker";
import { useTrainerHotkeys } from "./useTrainerHotkeys";
import { useTrainingController } from "./useTrainingController";
import { useTrainingSummaryPanel } from "./useTrainingSummaryPanel";

export function useTrainerWorkspace() {
	const studyStore = useStudy();
	const { study, activeStudyId, selectedChapterId, selectedColor, state, currentChapter } =
		studyStore;
	const account = useAccountLibrary({
		reconcileSelection: studyStore.reconcileSelection,
		lichessAccessToken: studyStore.lichessAccessToken,
		connectLichess: studyStore.connectLichess,
		disconnectLichess: studyStore.disconnectLichess,
	});
	const picker = useStudyPicker({
		studies: studyStore.studies,
		selectStudy: studyStore.selectStudy,
		lichessAccessToken: studyStore.lichessAccessToken,
		username: account.lichessUsername,
		connectLichess: studyStore.connectLichess,
		syncNow: account.syncProgressNow,
	});
	const training = useTrainingController({ state, study, currentChapter, selectedColor });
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
		trainingBoard: training.board.continuation,
		resetKey: training.resetKey,
		onTrainingMove: training.actions.playMove,
	});

	watch([freePlayActive, () => freePlay.moves.value.length], async () => {
		if (!freePlayActive.value) return;
		await nextTick();
		if (training.board.traceElement.value)
			training.board.traceElement.value.scrollTop =
				training.board.traceElement.value.scrollHeight;
	});

	function handleResetChapter() {
		if (!studyStore.resetChapterProgress()) return;
		freePlay.stop();
		training.actions.restartTraining();
	}

	function handleResetStudy() {
		if (!studyStore.resetStudyProgress()) return;
		freePlay.stop();
		training.actions.restartTraining();
	}

	const summaryPanel = useTrainingSummaryPanel({
		status: training.status,
		statusMessage: training.statusMessage,
		hasNextScheduledCard: training.queue.hasNextScheduledCard,
		upcomingReviewText: training.queue.upcomingReviewText,
		nextCard: training.actions.nextCard,
		practiceAnyway: training.actions.practiceAnyway,
	});

	useTrainerHotkeys({
		freePlay,
		freePlayActive,
		training,
		summary: summaryPanel,
		startFreePlay,
	});

	return {
		...studyStore,
		...account,
		picker,
		freePlay,
		freePlayActive,
		continuationBoard,
		onBoardMove,
		onBoardPremove,
		onBoardPremoveCancel,
		startFreePlay,
		training: { ...training, summary: summaryPanel },
		handleResetChapter,
		handleResetStudy,
		baseUrl: import.meta.env.BASE_URL,
		toFigurines,
	};
}
