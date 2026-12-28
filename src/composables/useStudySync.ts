import { ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { mergeStudies } from "../lib/merge";
import { withoutOrphanedStudyProgress } from "../lib/progress-reset";
import { fetchStudy } from "../lib/study";
import type { PersistedState, Study } from "../lib/types";

export function useStudySync({
	state,
	studies,
	study,
	selectedChapterId,
	lichessAccessToken,
	error,
}: {
	state: Ref<PersistedState>;
	studies: ComputedRef<Study[]>;
	study: ComputedRef<Study | undefined>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	error: Ref<string>;
}) {
	const isSyncing = ref(false);

	async function syncStudy() {
		if (!study.value || isSyncing.value) return;
		isSyncing.value = true;
		error.value = "";

		try {
			const incoming = await fetchStudy({
				input: study.value.url,
				accessToken: lichessAccessToken.value || undefined,
			});
			const merged = mergeStudies({ previous: study.value, incoming });
			state.value.studies = studies.value.map((item) =>
				item.id === merged.id ? merged : item
			);
			state.value.progress = withoutOrphanedStudyProgress({
				progress: state.value.progress,
				study: merged,
			});
			selectedChapterId.value = merged.chapters.some(
				(chapter) => chapter.id === selectedChapterId.value
			)
				? selectedChapterId.value
				: (merged.chapters[0]?.id ?? "");
		} catch (caught) {
			error.value =
				caught instanceof Error ? caught.message : i18n.global.t("errors.syncFailed");
		} finally {
			isSyncing.value = false;
		}
	}

	return { isSyncing, syncStudy };
}
