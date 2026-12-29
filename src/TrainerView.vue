<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import AccountMenu from "./components/AccountMenu.vue";
import ChessBoard from "./components/ChessBoard.vue";
import FreePlayPanel from "./components/FreePlayPanel.vue";
import Icon from "./components/Icon.vue";
import LandingSyncCard from "./components/LandingSyncCard.vue";
import LocaleSwitcher from "./components/LocaleSwitcher.vue";
import MoveText from "./components/MoveText.vue";
import StudyMenu from "./components/StudyMenu.vue";
import StudyPickerModal from "./components/StudyPickerModal.vue";
import SyncStatusLine from "./components/SyncStatusLine.vue";
import { useGamification } from "./composables/useGamification";
import { useTrainerWorkspace } from "./composables/useTrainerWorkspace";
import { buildSanTrace, traceLabel } from "./lib/trace";

const {
	state,
	studies,
	study,
	activeStudyId,
	isConnectingLichess,
	studyUrl,
	currentChapter,
	selectedChapterId,
	selectedColor,
	isImporting,
	isSyncing,
	showImport,
	error,
	importStudy,
	syncStudy,
	switchStudy,
	removeStudy,
	accountUser,
	signedIn,
	syncStatus,
	accountError,
	signInToSync,
	signOutAccount,
	syncProgressNow,
	picker,
	openImport,
	closeImport,
	handleResetChapter,
	handleResetStudy,
	freePlay,
	freePlayActive,
	continuationBoard,
	onBoardMove,
	onBoardPremove,
	onBoardPremoveCancel,
	startFreePlay,
	queueStats,
	reviewScheduleText,
	cardIsReview,
	reviewDueNow,
	sessionReviews,
	status,
	statusText,
	canMove,
	isFork,
	branchesVisible,
	toggleBranches,
	traceMoves,
	currentLineLabel,
	branchLabel,
	currentComment,
	traceElement,
	revealMove,
	nextCard,
	practiceAnyway,
	baseUrl,
	importInput,
	toFigurines,
} = useTrainerWorkspace();

const {
	open: pickerOpen,
	loading: pickerLoading,
	importing: pickerImporting,
	filtered: pickerItems,
	query: pickerQuery,
	selected: pickerSelected,
	selectedIds: pickerSelectedIds,
	progress: pickerProgress,
	error: pickerError,
} = picker;

const { t } = useI18n();
const { userStats, streakState, formattedPoints, gamificationTitle } = useGamification(state);

const freePlayTrace = computed(() =>
	buildSanTrace({ startFen: freePlay.startFen.value, moves: freePlay.moves.value })
);
const sidebarTrace = computed(() =>
	freePlayActive.value ? freePlayTrace.value : traceMoves.value
);
const sidebarLineLabel = computed(() => {
	if (!freePlayActive.value) return currentLineLabel.value;
	const last = sidebarTrace.value.at(-1);
	return last ? traceLabel(last) : t("board.start");
});
</script>

<template>
	<div class="app-shell workspace-shell">
		<header class="topbar">
			<RouterLink
				class="brand"
				:to="{ name: 'trainer' }"
				:aria-label="t('brand.home')"
			>
				<img
					class="brand-mark"
					:src="`${baseUrl}favicon.svg`"
					alt=""
					width="36"
					height="36"
				/>
				<span>bookworm</span>
			</RouterLink>
			<div class="topbar-actions">
				<AccountMenu
					:user="accountUser"
					:signed-in="signedIn"
					:status="syncStatus"
					:error="accountError"
					:connecting="isConnectingLichess"
					@sign-in="signInToSync"
					@sign-out="signOutAccount"
					@sync="syncProgressNow"
					@browse="picker.openPicker()"
				/>
				<LocaleSwitcher />
			</div>
		</header>

		<main
			v-if="!study"
			class="landing"
		>
			<section class="hero">
				<h1>{{ t("hero.titleTop") }}<br /><em>{{ t("hero.titleAccent") }}</em></h1>
				<p class="hero-copy">
					{{ t("hero.copy") }}
				</p>

				<form
					class="import-form"
					@submit.prevent="importStudy"
				>
					<label for="study-url">{{ t("import.label") }}</label>
					<div class="import-row">
						<input
							id="study-url"
							v-model="studyUrl"
							type="text"
							placeholder="https://lichess.org/study/…"
							autocomplete="off"
							spellcheck="false"
							required
						/>
						<button
							class="primary-button"
							type="submit"
							:disabled="isImporting"
						>
							{{ isImporting ? t("import.importing") : t("import.submit") }}
						</button>
					</div>
					<p class="form-hint">
						{{ t("import.hint") }}
					</p>
					<p
						v-if="error"
						class="error-message"
						role="alert"
					>
						{{ error }}
					</p>
				</form>

				<LandingSyncCard
					:signed-in="signedIn"
					:username="accountUser?.username ?? ''"
					:status="syncStatus"
					:connecting="isConnectingLichess"
					@sign-in="signInToSync"
					@browse="picker.openPicker()"
				/>
			</section>

			<ol
				class="landing-steps"
				:aria-label="t('hero.stepsLabel')"
				role="list"
			>
				<li>
					<span aria-hidden="true">01</span>
					<div>
						<h2>{{ t("hero.steps.open.title") }}</h2>
						<p>{{ t("hero.steps.open.text") }}</p>
					</div>
				</li>
				<li>
					<span aria-hidden="true">02</span>
					<div>
						<h2>{{ t("hero.steps.play.title") }}</h2>
						<p>{{ t("hero.steps.play.text") }}</p>
					</div>
				</li>
				<li>
					<span aria-hidden="true">03</span>
					<div>
						<h2>{{ t("hero.steps.stick.title") }}</h2>
						<p>{{ t("hero.steps.stick.text") }}</p>
					</div>
				</li>
			</ol>
		</main>

		<main
			v-else
			class="workspace"
		>
			<section class="study-heading">
				<div>
					<p class="eyebrow">{{ t("study.current") }}</p>
					<a
						class="study-title"
						:href="study.url"
						target="_blank"
						rel="noreferrer"
					>
						{{ study.title }} <span>↗</span>
					</a>
				</div>
				<StudyMenu
					:syncing="isSyncing"
					@add="openImport"
					@sync="syncStudy"
					@browse="picker.openPicker()"
					@reset-chapter="handleResetChapter"
					@reset-study="handleResetStudy"
					@remove="removeStudy"
				/>
			</section>

			<form
				v-if="showImport"
				class="import-form library-import"
				@submit.prevent="importStudy"
				@keydown.esc="closeImport"
			>
				<label for="new-study-url">{{ t("import.addLabel") }}</label>
				<div class="import-row">
					<input
						id="new-study-url"
						ref="importInput"
						v-model="studyUrl"
						type="text"
						placeholder="https://lichess.org/study/…"
						autocomplete="off"
						spellcheck="false"
						required
					/>
					<button
						class="primary-button"
						type="submit"
						:disabled="isImporting"
					>
						{{ isImporting ? t("import.importing") : t("import.submit") }}
					</button>
					<button
						class="secondary-button"
						type="button"
						:disabled="isImporting"
						@click="closeImport"
					>
						{{ t("import.cancel") }}
					</button>
				</div>
			</form>

			<SyncStatusLine
				v-if="!signedIn"
				:signed-in="signedIn"
				:status="syncStatus"
				@sign-in="signInToSync"
				@sync="syncProgressNow"
				@browse="picker.openPicker()"
			/>

			<section class="training-controls">
				<label>
					<span>{{ t("study.label") }}</span>
					<select
						:value="activeStudyId"
						@change="switchStudy"
					>
						<option
							v-for="item in studies"
							:key="item.id"
							:value="item.id"
						>
							{{ item.title }}
						</option>
					</select>
				</label>
				<label>
					<span>{{ t("study.chapter") }}</span>
					<select v-model="selectedChapterId">
						<option
							v-for="chapter in study.chapters"
							:key="chapter.id"
							:value="chapter.id"
						>
							{{ chapter.title }}
						</option>
					</select>
				</label>
				<fieldset>
					<legend>{{ t("study.trainAs") }}</legend>
					<div class="color-switch">
						<button
							:class="{ active: selectedColor === 'white' }"
							type="button"
							@click="selectedColor = 'white'"
						>
							<span class="piece-dot white" /> {{ t("study.white") }}
						</button>
						<button
							:class="{ active: selectedColor === 'black' }"
							type="button"
							@click="selectedColor = 'black'"
						>
							<span class="piece-dot black" /> {{ t("study.black") }}
						</button>
					</div>
				</fieldset>
			</section>

			<p
				v-if="error"
				class="error-message workspace-error"
				role="alert"
			>
				{{ error }}
			</p>

			<div class="training-grid">
				<section class="board-panel">
					<ChessBoard
						v-if="continuationBoard.fen"
						v-bind="continuationBoard"
						:orientation="selectedColor"
						@move="onBoardMove"
						@premove="onBoardPremove"
						@premove-cancel="onBoardPremoveCancel"
					/>
				</section>

				<aside class="memory-panel">
					<section class="status-section">
						<FreePlayPanel
							v-if="freePlayActive"
							:session="freePlay"
						/>

						<div
							v-else
							class="status-content"
							:class="status"
							aria-live="polite"
						>
							<div class="task-label-row">
								<span class="task-label">{{
									status === "complete" ? t("training.done") : t("training.label")
								}}</span>
							</div>
							<p class="status-text">
								<MoveText
									:text="
										status === 'caughtUp' && reviewDueNow
											? t('training.reviewDueNow')
											: statusText
									"
								/>
							</p>

							<p
								v-if="
									reviewScheduleText &&
									((status === 'complete' && cardIsReview) ||
										(status === 'caughtUp' && !reviewDueNow))
								"
								class="status-hint"
							>
								{{ reviewScheduleText }}
							</p>

							<div
								v-if="status === 'caughtUp'"
								class="status-actions"
							>
								<button
									class="primary-button"
									type="button"
									@click="reviewDueNow ? nextCard() : practiceAnyway()"
								>
									{{
										reviewDueNow
											? t("training.reviewNow")
											: t("training.reviewPosition")
									}}
								</button>
							</div>
							<div
								v-else-if="status === 'complete'"
								class="status-actions"
							>
								<button
									class="primary-button"
									type="button"
									@click="nextCard"
								>
									{{ t("training.nextPosition") }}
								</button>
								<button
									class="secondary-button"
									type="button"
									@click="startFreePlay"
								>
									{{ t("freePlay.button") }}
								</button>
							</div>
							<div
								v-else-if="canMove && (isFork || status !== 'learn')"
								class="status-actions"
							>
								<button
									class="secondary-button"
									type="button"
									@click="isFork ? toggleBranches() : revealMove()"
								>
									{{
										isFork
											? branchesVisible
												? t("training.hideBranches")
												: t("training.showBranches")
											: t("training.revealMove")
									}}
								</button>
								<div
									v-if="isFork && branchesVisible"
									class="branch-legend"
								>
									<span
										><i class="branch-dot new" />{{
											t("training.legendNew")
										}}</span
									>
									<span
										><i class="branch-dot review" />{{
											t("training.legendReview")
										}}</span
									>
									<span
										><i class="branch-dot learned" />{{
											t("training.legendLearned")
										}}</span
									>
								</div>
							</div>
						</div>
					</section>

					<section class="queue-section">
						<div class="section-heading">
							<h2>{{ t("panel.reviewProgress") }}</h2>
							<span>{{
								t("panel.recalled", { percent: queueStats.recalledPercent })
							}}</span>
						</div>
						<p class="session-count">
							{{ t("panel.sessionCount", { count: sessionReviews }) }}
						</p>
						<div class="memory-track">
							<span :style="{ width: `${queueStats.recalledPercent}%` }" />
						</div>
						<div class="queue-stats">
							<div>
								<strong>{{ queueStats.new }}</strong
								><span>{{ t("panel.new") }}</span>
							</div>
							<div>
								<strong>{{ queueStats.learning }}</strong
								><span>{{ t("panel.learning") }}</span>
							</div>
							<div>
								<strong>{{ queueStats.dueReview }}</strong
								><span>{{ t("panel.dueReview") }}</span>
							</div>
						</div>
						<div
							class="gam-row"
							:title="gamificationTitle"
						>
							<div :class="['gam-tile streak', streakState]">
								<Icon
									name="flame"
									:size="15"
								/>
								<strong>{{ userStats.streakDays }}</strong>
								<span>{{ t("panel.streakUnit") }}</span>
							</div>
							<div class="gam-tile points">
								<Icon
									name="star"
									:size="15"
								/>
								<strong>{{ formattedPoints }}</strong>
								<span>{{ t("panel.pointsUnit") }}</span>
							</div>
						</div>
					</section>

					<section class="line-section">
						<div class="section-heading">
							<h2>{{ t("panel.currentLine") }}</h2>
							<span v-if="!freePlayActive"
								>{{ branchLabel }} · {{ currentLineLabel }}</span
							>
							<span v-else>{{ sidebarLineLabel }}</span>
						</div>
						<p
							v-if="sidebarTrace.length"
							ref="traceElement"
							class="move-trace"
						>
							<span
								v-for="move in sidebarTrace"
								:key="move.id"
								class="trace-item"
							>
								<small v-if="move.label">{{ move.label }}</small>
								<span
									class="trace-san"
									:class="{ current: move.current }"
									:aria-current="move.current ? 'step' : undefined"
								>
									{{ toFigurines(move.san) }}
								</span>
							</span>
						</p>
						<p
							v-else
							class="muted"
						>
							{{ t("panel.emptyTrace") }}
						</p>
						<div
							v-if="currentComment"
							class="position-note"
						>
							<span>{{ t("panel.positionNote") }}</span>
							<p>{{ currentComment }}</p>
						</div>
					</section>

					<section class="rhythm-section">
						<h2>{{ t("panel.rhythm.title") }}</h2>
						<div>
							<span class="rhythm-mark correct" />
							<p>
								<strong>{{ t("panel.rhythm.correct") }}</strong
								>{{ t("panel.rhythm.correctSchedule") }}
							</p>
						</div>
						<div>
							<span class="rhythm-mark wrong" />
							<p>
								<strong>{{ t("panel.rhythm.mistake") }}</strong
								>{{ t("panel.rhythm.mistakeSchedule") }}
							</p>
						</div>
					</section>
				</aside>
			</div>
		</main>

		<StudyPickerModal
			:open="pickerOpen"
			:loading="pickerLoading"
			:importing="pickerImporting"
			:items="pickerItems"
			:query="pickerQuery"
			:selected="pickerSelected"
			:selected-count="pickerSelectedIds.length"
			:imported-ids="studies.map((s) => s.id)"
			:progress="pickerProgress"
			:error="pickerError"
			@update:query="pickerQuery = $event"
			@toggle="picker.toggle($event)"
			@close="picker.close()"
			@select-all="picker.selectAllFiltered()"
			@clear="picker.clearSelection()"
			@import="picker.importSelected()"
			@retry="picker.loadList()"
		/>
	</div>
</template>
