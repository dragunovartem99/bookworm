import { ref } from "vue";
import type { Ref } from "vue";

import type { SessionStatus, StatusMessage, TrainingPosition } from "../lib/types";

export type TrainingSession = {
	visitedFens: Set<string>;
	currentPosition: Ref<TrainingPosition | null>;
	status: Ref<SessionStatus>;
	statusMessage: Ref<StatusMessage>;
	hadMistake: Ref<boolean>;
	cardIsReview: Ref<boolean>;
	sessionReviews: Ref<number>;
	resetKey: Ref<number>;
};

export function useTrainingSession(): TrainingSession {
	return {
		visitedFens: new Set<string>(),
		currentPosition: ref<TrainingPosition | null>(null),
		status: ref("ready"),
		statusMessage: ref<StatusMessage>({ key: "training.prompt.findMove" }),
		hadMistake: ref(false),
		cardIsReview: ref(false),
		sessionReviews: ref(0),
		resetKey: ref(0),
	};
}
