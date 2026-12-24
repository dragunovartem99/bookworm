<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useI18n } from "vue-i18n";

import ChessBoard from "./components/ChessBoard.vue";
import FreePlayPanel from "./components/FreePlayPanel.vue";
import LichessAuth from "./components/LichessAuth.vue";
import LocaleSwitcher from "./components/LocaleSwitcher.vue";
import MoveText from "./components/MoveText.vue";
import StudyMenu from "./components/StudyMenu.vue";
import { useContinuation } from "./composables/useContinuation";
import { useStudy } from "./composables/useStudy";
import { useTrainerSession } from "./composables/useTrainerSession";
import { toFigurines } from "./lib/notation";

const {
	studies,
	study,
	activeStudyId,
	studyUrl,
	lichessAccessToken,
	isConnectingLichess,
	currentChapter,
	selectedChapterId,
	selectedColor,
	isImporting,
	isSyncing,
	showImport,
	error,
	state,
	importStudy,
	syncStudy,
	connectLichess,
	disconnectLichess,
	switchStudy,
	removeStudy,
	resetChapterProgress,
	resetStudyProgress,
} = useStudy();
const training = useTrainerSession({ state, study, currentChapter, selectedColor });
const {
	queueStats,
	upcomingReviewText,
	sessionReviews,
	status,
	statusMessage,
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
} = training;
const {
	freePlay,
	freePlayActive,
	board: continuationBoard,
	onBoardMove,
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

function openImport() {
	showImport.value = true;
	void nextTick(() => importInput.value?.focus());
}

function closeImport() {
	showImport.value = false;
	error.value = "";
}
const statusText = computed(() => t(statusMessage.value.key, statusMessage.value.params ?? {}));

function handleResetChapter() {
	if (!resetChapterProgress()) return;
	freePlay.stop();
	training.restartTraining();
}

function handleResetStudy() {
	if (!resetStudyProgress()) return;
	freePlay.stop();
	training.restartTraining();
}
</script>

<template>
	<div class="app-shell">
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
			<LocaleSwitcher />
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
					<div class="import-meta">
						<p class="form-hint">
							{{ t("import.hint") }}
						</p>
						<LichessAuth
							:connected="lichessAccessToken !== ''"
							:connecting="isConnectingLichess"
							@connect="connectLichess"
							@disconnect="disconnectLichess"
						/>
					</div>
					<p
						v-if="error"
						class="error-message"
						role="alert"
					>
						{{ error }}
					</p>
				</form>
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

			<LichessAuth
				class="workspace-auth"
				:connected="lichessAccessToken !== ''"
				:connecting="isConnectingLichess"
				@connect="connectLichess"
				@disconnect="disconnectLichess"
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
					/>

					<FreePlayPanel
						v-if="freePlayActive"
						:session="freePlay"
					/>

					<div
						v-else
						class="move-feedback"
						:class="status"
						aria-live="polite"
					>
						<div class="task-copy">
							<span class="task-label">{{
								status === "complete" ? t("training.done") : t("training.label")
							}}</span>
							<div>
								<p><MoveText :text="statusText" /></p>
							</div>
						</div>
						<div
							v-if="status === 'caughtUp'"
							class="caught-up"
						>
							<span v-if="upcomingReviewText">{{
								t("training.nextReview", { time: upcomingReviewText })
							}}</span>
							<button
								class="secondary-button"
								type="button"
								@click="practiceAnyway"
							>
								{{ t("training.reviewPosition") }}
							</button>
						</div>
						<div
							v-else-if="status === 'complete'"
							class="complete-actions"
						>
							<button
								class="secondary-button compact"
								type="button"
								@click="startFreePlay"
							>
								{{ t("freePlay.button") }}
							</button>
							<button
								class="primary-button compact"
								type="button"
								@click="nextCard"
							>
								{{ t("training.nextPosition") }}
							</button>
						</div>
						<div
							v-else-if="canMove && (isFork || status !== 'learn')"
							class="hint-control"
						>
							<button
								v-if="isFork"
								class="hint-button"
								type="button"
								@click="toggleBranches"
							>
								{{
									branchesVisible
										? t("training.hideBranches")
										: t("training.showBranches")
								}}
							</button>
							<button
								v-else
								class="hint-button"
								type="button"
								@click="revealMove"
							>
								{{ t("training.revealMove") }}
							</button>
							<div
								v-if="isFork && branchesVisible"
								class="branch-legend"
							>
								<span
									><i class="branch-dot new" />{{ t("training.legendNew") }}</span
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

				<aside class="memory-panel">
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
					</section>

					<section class="line-section">
						<div class="section-heading">
							<h2>{{ t("panel.currentLine") }}</h2>
							<span>{{ branchLabel }} · {{ currentLineLabel }}</span>
						</div>
						<p
							v-if="traceMoves.length"
							ref="traceElement"
							class="move-trace"
						>
							<span
								v-for="move in traceMoves"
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

					<p class="privacy-note">{{ t("panel.privacy") }}</p>
				</aside>
			</div>
		</main>
	</div>
</template>
