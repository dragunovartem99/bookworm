import { ref } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { fetchStudy } from "../lib/study";
import { upsertLocalStudies } from "../lib/study-edits";
import type { PersistedState, Study } from "../lib/types";
import { commitLocalEdit } from "../lib/user-storage";

export function useStudySync({
	state,
	study,
	selectedChapterId,
	lichessAccessToken,
	error,
}: {
	state: Ref<PersistedState>;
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
			state.value = commitLocalEdit({
				edit: ({ state: s, outbox }) =>
					upsertLocalStudies({ state: s, outbox, incoming: [incoming] }),
			});
			const merged = state.value.studies.find((item) => item.id === incoming.id) ?? incoming;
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
