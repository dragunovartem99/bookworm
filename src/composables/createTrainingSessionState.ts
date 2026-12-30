import { ref } from "vue";
import type { Ref } from "vue";

import type { SessionStatus, StatusMessage, TrainingPosition } from "../lib/types";

export type TrainingSessionState = {
	visitedFens: Set<string>;
	currentPosition: Ref<TrainingPosition | null>;
	targetMoveId: Ref<string | undefined>;
	status: Ref<SessionStatus>;
	statusMessage: Ref<StatusMessage>;
	hadMistake: Ref<boolean>;
	sessionReviews: Ref<number>;
	resetKey: Ref<number>;
};

export function createTrainingSessionState(): TrainingSessionState {
	return {
		visitedFens: new Set<string>(),
		currentPosition: ref<TrainingPosition | null>(null),
		targetMoveId: ref<string>(),
		status: ref("ready"),
		statusMessage: ref<StatusMessage>({ key: "training.prompt.findMove" }),
		hadMistake: ref(false),
		sessionReviews: ref(0),
		resetKey: ref(0),
	};
}
