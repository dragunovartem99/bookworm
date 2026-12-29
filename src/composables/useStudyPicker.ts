import { ref, watch } from "vue";
import type { ComputedRef, Ref } from "vue";

import { i18n } from "../i18n";
import { consumePickerIntent, markPickerIntent } from "../lib/picker-intent";
import { importStudiesByIds } from "../lib/study-batch-import";
import { applyImportedSelection } from "../lib/study-selection";
import type { PersistedState, Study } from "../lib/types";
import { usePickerList } from "./usePickerList";

export function useStudyPicker(options: {
	state: Ref<PersistedState>;
	studies: ComputedRef<Study[]>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	lichessAccessToken: Ref<string>;
	username: ComputedRef<string | undefined>;
	connectLichess: () => Promise<void>;
	syncNow: () => Promise<void>;
}) {
	const open = ref<boolean>(false);
	const importing = ref<boolean>(false);
	const progress = ref<{ done: number; total: number }>({ done: 0, total: 0 });
	let sessionId = 0;
	const list = usePickerList({
		studies: options.studies,
		username: options.username,
		accessToken: () => options.lichessAccessToken.value,
	});

	function close() {
		sessionId++;
		open.value = false;
		list.invalidateLoad();
	}

	async function openPicker() {
		sessionId++;
		if (!options.lichessAccessToken.value) {
			markPickerIntent();
			await options.connectLichess();
			return;
		}
		open.value = true;
		list.query.value = "";
		await list.loadList();
	}

	async function importSelected() {
		const ids = list.selectedIds.value;
		if (importing.value || ids.length === 0) return;
		importing.value = true;
		const currentSession = sessionId;
		list.error.value = "";
		progress.value = { done: 0, total: ids.length };

		try {
			const { imported, failed } = await importStudiesByIds({
				ids,
				accessToken: options.lichessAccessToken.value,
				onProgress: (done) => {
					progress.value = { ...progress.value, done };
				},
			});
			applyImportedSelection({
				state: options.state,
				activeStudyId: options.activeStudyId,
				selectedChapterId: options.selectedChapterId,
				imported,
			});
			void options.syncNow();

			// Modal was closed or reopened meanwhile: import result already applied to
			// the library, do not touch the fresh modal state.
			if (sessionId !== currentSession) return;

			if (failed === 0) {
				sessionId++;
				open.value = false;
				return;
			}
			await list.loadList();
			if (sessionId === currentSession) {
				list.error.value = i18n.global.t("picker.partialError", {
					count: failed,
					total: ids.length,
				});
			}
		} finally {
			importing.value = false;
		}
	}

	watch(
		options.lichessAccessToken,
		(token) => {
			if (token && consumePickerIntent()) void openPicker();
		},
		{ immediate: true }
	);

	return {
		...list,
		open,
		importing,
		progress,
		openPicker,
		close,
		importSelected,
	};
}
