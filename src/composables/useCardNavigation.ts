export function useCardNavigation({
	invalidate,
	chooseNextCard,
	session,
	hasCards,
}: {
	invalidate: () => void;
	chooseNextCard: (force: boolean) => void;
	session: { status: { value: string } };
	hasCards: () => boolean;
}) {
	function nextCard() {
		invalidate();
		chooseNextCard(false);

		// When nothing is due anymore, keep explicit "next position" clicks moving
		// through least recently reviewed cards instead of bouncing to "nothing due".
		if (session.status.value === "caughtUp" && hasCards()) chooseNextCard(true);
	}

	function practiceAnyway() {
		invalidate();
		chooseNextCard(true);
	}

	return { nextCard, practiceAnyway };
}
