import { computed, onScopeDispose, reactive, ref, watch } from "vue";
import type { Ref } from "vue";

import { createFreePlayGame } from "../lib/free-play-game";
import { initialFreePlaySnapshot } from "../lib/free-play-store";
import { clampElo, MAIA_ELO_DEFAULT } from "../lib/maia/settings";
import { legalDests } from "../lib/repertoire";
import type { BoardColor } from "../lib/types";
import { useFreePlayPremove } from "./useFreePlayPremove";
import { createMaiaClient } from "./useMaiaClient";
import type { MaiaClient } from "./useMaiaClient";

const ELO_STORAGE_KEY = "bookworm:maia-elo";

function loadElo(): number {
	try {
		const stored = localStorage.getItem(ELO_STORAGE_KEY);
		return stored === null ? MAIA_ELO_DEFAULT : clampElo(Number(stored));
	} catch {
		return MAIA_ELO_DEFAULT;
	}
}

function saveElo(elo: number) {
	try {
		localStorage.setItem(ELO_STORAGE_KEY, String(elo));
	} catch {
		// Preferences are a convenience, never worth breaking play over.
	}
}

export function useFreePlay({
	selectedColor,
	client = createMaiaClient(),
	moveDelayMs = 350,
}: {
	selectedColor: Ref<BoardColor>;
	client?: MaiaClient;
	moveDelayMs?: number;
}) {
	const snapshot = reactive(initialFreePlaySnapshot());
	const elo = ref(loadElo());
	const resetKey = ref(0);

	const game = createFreePlayGame({
		client,
		getColor: () => selectedColor.value,
		getElo: () => elo.value,
		moveDelayMs,
		emit: (next) => {
			Object.assign(snapshot, next);
			resetKey.value += 1;
		},
	});

	watch(elo, (value) => saveElo(clampElo(value)));

	const active = computed(() => snapshot.active);
	const canMove = computed(() => snapshot.active && snapshot.phase === "playing");
	const premoveState = useFreePlayPremove({
		snapshot,
		selectedColor,
		playMove: (move) => game.playMove(move),
	});
	const dests = computed(() =>
		canMove.value ? legalDests(snapshot.fen) : new Map<string, string[]>()
	);

	onScopeDispose(() => game.dispose());

	return {
		active,
		startFen: computed(() => snapshot.startFen),
		fen: computed(() => snapshot.fen),
		lastMove: computed(() => snapshot.lastMove),
		moves: computed(() => snapshot.moves),
		statusMessage: computed(() => snapshot.statusMessage),
		elo,
		canMove,
		...premoveState,
		dests,
		resetKey,
		isSetup: computed(() => snapshot.phase === "setup"),
		start: (fen: string) => game.start(fen),
		begin: () => game.begin(),
		playMove: (move: { from: string; to: string; promotion?: "q" | "r" | "b" | "n" }) =>
			game.playMove(move),
		restart: () => game.restart(),
		stop: () => game.stop(),
		resume: () => game.resume(),
	};
}
