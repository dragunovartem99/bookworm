import { ref } from "vue";
import type { Ref } from "vue";

import type { RepertoireMove, SessionStatus, TrainingPosition } from "../lib/types";

export type TrainingSession = {
	visitedFens: Set<string>;
	currentPosition: Ref<TrainingPosition | null>;
	displayFen: Ref<string | null>;
	lastMove: Ref<RepertoireMove | null>;
	status: Ref<SessionStatus>;
	statusMessage: Ref<string>;
	hadMistake: Ref<boolean>;
	sessionReviews: Ref<number>;
	resetKey: Ref<number>;
};

export function useTrainingSession(): TrainingSession {
	return {
		visitedFens: new Set<string>(),
		currentPosition: ref<TrainingPosition | null>(null),
		displayFen: ref<string | null>(null),
		lastMove: ref<RepertoireMove | null>(null),
		status: ref("ready"),
		statusMessage: ref("Find your move"),
		hadMistake: ref(false),
		sessionReviews: ref(0),
		resetKey: ref(0),
	};
}
