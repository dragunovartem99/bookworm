import { downloadModel } from "../lib/maia/download";
import { maiaMove } from "../lib/maia/maia";
import type { BoardMoveInput } from "../lib/maia/position";
import { createMaiaSession } from "../lib/maia/session";
import type { MaiaSettings } from "../lib/maia/settings";

export type MaiaWorkerRequest =
	| { type: "ready" }
	| { type: "move"; id: number; fen: string; settings: MaiaSettings };

export type MaiaWorkerResponse =
	| { type: "ready" }
	| { type: "move"; id: number; move?: BoardMoveInput }
	| { type: "error"; id?: number; message: string };

const MODEL_URL = new URL(
	`${import.meta.env.BASE_URL}maia3/maia3_int8_f32.onnx`,
	self.location.origin
).href;

const session = createMaiaSession({ load: () => downloadModel({ url: MODEL_URL }) });
const post = self.postMessage.bind(self);
let queue = Promise.resolve();

async function answer(request: MaiaWorkerRequest): Promise<void> {
	if (request.type === "ready") {
		await session.ready();
		post({ type: "ready" } satisfies MaiaWorkerResponse);
		return;
	}

	const move = await maiaMove({
		session,
		fen: request.fen,
		elo: request.settings.elo,
		temperature: request.settings.temperature,
		topP: request.settings.topP,
	});
	post({ type: "move", id: request.id, move } satisfies MaiaWorkerResponse);
}

self.addEventListener("message", (event: MessageEvent<MaiaWorkerRequest>) => {
	const request = event.data;
	// Serialized so a move can never overtake a model download or a position before it.
	queue = queue
		.then(() => answer(request))
		.catch((error: unknown) =>
			post({
				type: "error",
				id: request.type === "move" ? request.id : undefined,
				message: error instanceof Error ? error.message : String(error),
			} satisfies MaiaWorkerResponse)
		);
});
