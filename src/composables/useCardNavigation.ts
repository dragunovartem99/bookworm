import { ref, watch } from "vue";

export function useCardNavigation({
	invalidate,
	chooseNextCard,
	session,
	hasCards,
	resetOn,
}: {
	invalidate: () => void;
	chooseNextCard: (force: boolean) => void;
	session: { status: { value: string } };
	hasCards: () => boolean;
	resetOn: () => string;
}) {
	// Finishing normal due work lands on the caught-up summary (with next review
	// date). Starting bonus practice from it chains cards without bouncing back.
	const extraPractice = ref(false);

	watch(resetOn, () => {
		extraPractice.value = false;
	});

	function reset() {
		extraPractice.value = false;
	}

	function nextCard() {
		invalidate();
		const wasExtra = extraPractice.value;
		chooseNextCard(false);

		if (session.status.value !== "caughtUp") {
			extraPractice.value = false;
			return;
		}
		if (wasExtra && hasCards()) chooseNextCard(true);
	}

	function practiceAnyway() {
		invalidate();
		extraPractice.value = true;
		chooseNextCard(true);
	}

	return { nextCard, practiceAnyway, resetNavigation: reset };
}
