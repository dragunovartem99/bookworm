import type { Ref } from "vue";

import type { LichessStudySummary } from "./lichess-account";
import { upsertLocalStudies } from "./study-edits";
import type { PersistedState, Study } from "./types";
import { commitLocalEdit } from "./user-storage";

export function filterStudyList({
	items,
	query,
}: {
	items: LichessStudySummary[];
	query: string;
}): LichessStudySummary[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return items;
	return items.filter((item) => item.title.toLowerCase().includes(needle));
}

export function defaultSelection({
	items,
	importedIds,
}: {
	items: LichessStudySummary[];
	importedIds: ReadonlySet<string>;
}): Record<string, boolean> {
	const next: Record<string, boolean> = {};
	for (const item of items) next[item.id] = !importedIds.has(item.id);
	return next;
}

export function withFilteredSelected({
	selected,
	filtered,
	importedIds,
}: {
	selected: Record<string, boolean>;
	filtered: LichessStudySummary[];
	importedIds: ReadonlySet<string>;
}): Record<string, boolean> {
	const next = { ...selected };
	for (const item of filtered) {
		if (!importedIds.has(item.id)) next[item.id] = true;
	}
	return next;
}

export function applyImportedSelection({
	state,
	activeStudyId,
	selectedChapterId,
	imported,
}: {
	state: Ref<PersistedState>;
	activeStudyId: Ref<string>;
	selectedChapterId: Ref<string>;
	imported: Study[];
}): void {
	if (imported.length === 0) return;
	state.value = commitLocalEdit({
		edit: ({ state: s, outbox }) =>
			upsertLocalStudies({ state: s, outbox, incoming: imported }),
	});
	activeStudyId.value = imported[0]!.id;
	selectedChapterId.value = imported[0]!.chapters[0]?.id ?? "";
}
