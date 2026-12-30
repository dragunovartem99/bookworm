import { createWebMaia } from "@dragunovartem99/maia/web";

import type { MaiaSettings } from "../lib/maia/settings";
import type { BoardMoveInput } from "../lib/types";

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

const maia = createWebMaia({ model: MODEL_URL, cacheName: "maia" });
const post = self.postMessage.bind(self);
let queue = Promise.resolve();

async function answer(request: MaiaWorkerRequest): Promise<void> {
	if (request.type === "ready") {
		await maia.ready();
		post({ type: "ready" } satisfies MaiaWorkerResponse);
		return;
	}

	const move = await maia.move({
		fen: request.fen,
		elo: request.settings.elo,
		temperature: request.settings.temperature,
		topP: request.settings.topP,
	});
	const boardMove: BoardMoveInput | undefined = move
		? {
				from: move.from,
				to: move.to,
				...(move.promotion ? { promotion: move.promotion } : {}),
			}
		: undefined;
	post({ type: "move", id: request.id, move: boardMove } satisfies MaiaWorkerResponse);
}

self.addEventListener("message", (event: MessageEvent<MaiaWorkerRequest>) => {
	const request = event.data;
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
