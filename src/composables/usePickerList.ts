import { computed, ref } from "vue";
import type { ComputedRef } from "vue";

import { i18n } from "../i18n";
import { fetchOwnerStudies } from "../lib/lichess-account";
import type { LichessStudySummary } from "../lib/lichess-account";
import { fetchLichessUsername } from "../lib/lichess-profile";
import { defaultSelection, filterStudyList, withFilteredSelected } from "../lib/study-selection";
import type { Study } from "../lib/types";

export function usePickerList(options: {
	studies: ComputedRef<Study[]>;
	username: ComputedRef<string | undefined>;
	accessToken: () => string;
}) {
	const loading = ref<boolean>(false);
	const items = ref<LichessStudySummary[]>([]);
	const query = ref<string>("");
	const selected = ref<Record<string, boolean>>({});
	const error = ref<string>("");
	let loadVersion = 0;

	const importedIds = computed(() => new Set(options.studies.value.map((s) => s.id)));
	const filtered = computed(() => filterStudyList({ items: items.value, query: query.value }));
	const selectedIds = computed(() =>
		Object.keys(selected.value).filter((id) => selected.value[id] && !importedIds.value.has(id))
	);

	async function loadList() {
		const version = ++loadVersion;
		loading.value = true;
		error.value = "";
		try {
			const token = options.accessToken();
			const username =
				options.username.value || (await fetchLichessUsername({ accessToken: token }));
			const list = await fetchOwnerStudies({ username, accessToken: token });
			if (version !== loadVersion) return;
			items.value = list;
			selected.value = defaultSelection({ items: list, importedIds: importedIds.value });
		} catch (caught) {
			if (version !== loadVersion) return;
			error.value =
				caught instanceof Error ? caught.message : i18n.global.t("picker.loadFailed");
		} finally {
			if (version === loadVersion) loading.value = false;
		}
	}

	function invalidateLoad() {
		loadVersion++;
		loading.value = false;
	}

	function selectAllFiltered() {
		selected.value = withFilteredSelected({
			selected: selected.value,
			filtered: filtered.value,
			importedIds: importedIds.value,
		});
	}

	function clearSelection() {
		selected.value = {};
	}

	function toggle(id: string) {
		if (importedIds.value.has(id)) return;
		selected.value = { ...selected.value, [id]: !selected.value[id] };
	}

	return {
		loading,
		items,
		query,
		selected,
		error,
		filtered,
		selectedIds,
		loadList,
		invalidateLoad,
		selectAllFiltered,
		clearSelection,
		toggle,
	};
}
