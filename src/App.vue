<script setup lang="ts">
import ChessBoard from "./components/ChessBoard.vue";
import LichessAuth from "./components/LichessAuth.vue";
import MoveText from "./components/MoveText.vue";
import { useProgress } from "./composables/useProgress";
import { useQueue } from "./composables/useQueue";
import { useStudy } from "./composables/useStudy";
import { useTraining } from "./composables/useTraining";
import { useTrainingBoard } from "./composables/useTrainingBoard";
import { toFigurines } from "./lib/notation";

const {
	state,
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
	importStudy,
	syncStudy,
	connectLichess,
	disconnectLichess,
	switchStudy,
	removeStudy,
} = useStudy();
const { progressFor, isMoveNew, needsReview, hasUnseenMoves, eligibleMoves, reviewMove } =
	useProgress({
		state,
		study,
		currentChapter,
		selectedColor,
	});
const {
	cards,
	stats: queueStats,
	upcomingReviewText,
	nextCard: nextTrainingCard,
} = useQueue({ currentChapter, selectedColor, progressFor });
const {
	currentPosition,
	status,
	statusMessage,
	sessionReviews,
	resetKey,
	playMove,
	revealMove,
	nextCard,
	practiceAnyway,
} = useTraining({
	study,
	currentChapter,
	selectedColor,
	cards,
	reviewMove,
	isMoveNew,
	hasUnseenMoves,
	eligibleMoves,
	nextCard: nextTrainingCard,
});
const {
	canMove,
	isFork,
	branchesVisible,
	toggleBranches,
	boardDests,
	boardFen,
	lastMove,
	traceMoves,
	currentLineLabel,
	branchLabel,
	currentComment,
	traceElement,
	hintArrows,
} = useTrainingBoard({
	currentChapter,
	currentPosition,
	status,
	isMoveNew,
	needsReview,
	eligibleMoves,
});
</script>

<template>
	<div class="app-shell">
		<header class="topbar">
			<a
				class="brand"
				href="./"
				aria-label="Bookworm home"
			>
				<img
					class="brand-mark"
					src="/favicon.svg"
					alt=""
					width="36"
					height="36"
				/>
				<span>bookworm</span>
			</a>
		</header>

		<main
			v-if="!study"
			class="landing"
		>
			<section class="hero">
				<h1>Go a move<br /><em>deeper.</em></h1>
				<p class="hero-copy">
					Give the worm a Lichess study. It plays the other side of your opening lines and
					brings back the moves you haven’t got down yet.
				</p>

				<form
					class="import-form"
					@submit.prevent="importStudy"
				>
					<label for="study-url">Lichess study link</label>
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
							{{ isImporting ? "Importing…" : "Import study" }}
						</button>
					</div>
					<div class="import-meta">
						<p class="form-hint">
							A study ID works too. Your progress stays in this browser.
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
				aria-label="How Bookworm works"
				role="list"
			>
				<li>
					<span aria-hidden="true">01</span>
					<div>
						<h2>Open the book</h2>
						<p>Import a study, then pick a chapter and a color.</p>
					</div>
				</li>
				<li>
					<span aria-hidden="true">02</span>
					<div>
						<h2>Play your side</h2>
						<p>Follow the arrows for new moves. Then find them from memory.</p>
					</div>
				</li>
				<li>
					<span aria-hidden="true">03</span>
					<div>
						<h2>Make it stick</h2>
						<p>
							Miss a move and it comes back sooner. Get it right and earn a longer
							break.
						</p>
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
					<p class="eyebrow">CURRENT STUDY</p>
					<a
						class="study-title"
						:href="study.url"
						target="_blank"
						rel="noreferrer"
					>
						{{ study.title }} <span>↗</span>
					</a>
				</div>
				<div class="study-actions">
					<button
						class="text-button"
						@click="showImport = !showImport"
					>
						Add study
					</button>
					<button
						class="text-button"
						:disabled="isSyncing"
						@click="syncStudy"
					>
						{{ isSyncing ? "Syncing…" : "Sync with Lichess" }}
					</button>
					<button
						class="text-button danger"
						@click="removeStudy"
					>
						Remove
					</button>
				</div>
			</section>

			<form
				v-if="showImport"
				class="import-form library-import"
				@submit.prevent="importStudy"
			>
				<label for="new-study-url">Add a Lichess study</label>
				<div class="import-row">
					<input
						id="new-study-url"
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
						{{ isImporting ? "Importing…" : "Import study" }}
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
					<span>Study</span>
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
					<span>Chapter</span>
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
					<legend>Train as</legend>
					<div class="color-switch">
						<button
							:class="{ active: selectedColor === 'white' }"
							type="button"
							@click="selectedColor = 'white'"
						>
							<span class="piece-dot white" /> White
						</button>
						<button
							:class="{ active: selectedColor === 'black' }"
							type="button"
							@click="selectedColor = 'black'"
						>
							<span class="piece-dot black" /> Black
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
					<div
						class="move-feedback"
						:class="status"
						aria-live="polite"
					>
						<div class="task-copy">
							<span class="task-label">{{
								status === "complete" ? "DONE" : "TRAINING"
							}}</span>
							<div>
								<p><MoveText :text="statusMessage" /></p>
							</div>
						</div>
						<div
							v-if="status === 'caughtUp'"
							class="caught-up"
						>
							<span v-if="upcomingReviewText"
								>Next review: {{ upcomingReviewText }}</span
							>
							<button
								class="secondary-button"
								@click="practiceAnyway"
							>
								Review a position
							</button>
						</div>
						<button
							v-else-if="status === 'complete'"
							class="primary-button compact"
							@click="nextCard"
						>
							Next position →
						</button>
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
								{{ branchesVisible ? "Hide branches" : "Show branches" }}
							</button>
							<button
								v-else
								class="hint-button"
								type="button"
								@click="revealMove"
							>
								Reveal move
							</button>
							<div
								v-if="isFork && branchesVisible"
								class="branch-legend"
							>
								<span><i class="branch-dot new" />New</span>
								<span><i class="branch-dot review" />Review</span>
								<span><i class="branch-dot learned" />Learned</span>
							</div>
						</div>
					</div>

					<ChessBoard
						v-if="boardFen"
						:fen="boardFen"
						:orientation="selectedColor"
						:dests="boardDests"
						:interactive="canMove"
						:last-move="lastMove"
						:hint-arrows="hintArrows"
						:reset-key="resetKey"
						@move="playMove"
					/>
				</section>

				<aside class="memory-panel">
					<section class="queue-section">
						<div class="section-heading">
							<h2>Review progress</h2>
							<span>{{ queueStats.recalledPercent }}% recalled</span>
						</div>
						<p class="session-count">{{ sessionReviews }} reviewed this session</p>
						<div class="memory-track">
							<span :style="{ width: `${queueStats.recalledPercent}%` }" />
						</div>
						<div class="queue-stats">
							<div><strong>{{ queueStats.new }}</strong><span>new</span></div>
							<div>
								<strong>{{ queueStats.learning }}</strong><span>learning</span>
							</div>
							<div>
								<strong>{{ queueStats.dueReview }}</strong><span>due review</span>
							</div>
						</div>
					</section>

					<section class="line-section">
						<div class="section-heading">
							<h2>Current line</h2>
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
							Moves in this line will appear here.
						</p>
						<div
							v-if="currentComment"
							class="position-note"
						>
							<span>Position note</span>
							<p>{{ currentComment }}</p>
						</div>
					</section>

					<section class="rhythm-section">
						<h2>Memory rhythm</h2>
						<div>
							<span class="rhythm-mark correct" />
							<p><strong>Correct</strong>Tomorrow, then ×2</p>
						</div>
						<div>
							<span class="rhythm-mark wrong" />
							<p><strong>Mistake</strong>Again next</p>
						</div>
					</section>

					<p class="privacy-note">Your studies and progress are saved in this browser.</p>
				</aside>
			</div>
		</main>
	</div>
</template>
