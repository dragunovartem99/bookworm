import type { MaiaPromotion } from "@dragunovartem99/maia";

export type BoardColor = "white" | "black";

export type SessionStatus =
	| "learn"
	| "ready"
	| "wrong"
	| "correct"
	| "opponent"
	| "complete"
	| "caughtUp"
	| "empty";

export type RepertoireMove = {
	id: string;
	san: string;
	from: string;
	to: string;
	promotion?: string;
	fen: string;
	comment?: string;
	children: RepertoireMove[];
};

export type Chapter = {
	id: string;
	title: string;
	fen: string;
	moves: RepertoireMove[];
};

export type Study = {
	id: string;
	url: string;
	title: string;
	color?: BoardColor;
	importedAt: string;
	updatedAt?: string;
	chapters: Chapter[];
};

export type TrainingCard = {
	position: TrainingPosition;
	move: RepertoireMove;
	order: number;
};

export type TrainingPosition = {
	id: string;
	fen: string;
	moves: RepertoireMove[];
	path: RepertoireMove[];
	branchLevel: number;
};

export type HintArrow = {
	move: RepertoireMove;
	status: "new" | "review" | "learned";
};

export type ReviewResult = "guided" | "recalled" | "failed";

export type StatusMessage = {
	key: string;
	params?: Record<string, string | number>;
};

export type CardProgress = {
	due: string;
	interval: number;
	reviews: number;
	lapses: number;
	lastReviewed?: string;
};

export type Preferences = {
	chapterId?: string;
	color: BoardColor;
};

export type UserStats = {
	totalPoints: number;
	streakDays: number;
	lastDay: string;
	updatedAt: number;
};

export type PersistedState = {
	version: 4;
	studies: Study[];
	activeStudyId?: string;
	progress: Record<string, CardProgress>;
	preferences: Preferences;
	stats?: UserStats;
};

export type PromotionLetter = MaiaPromotion;

export type BoardMoveInput = {
	from: string;
	to: string;
	promotion?: PromotionLetter;
};
