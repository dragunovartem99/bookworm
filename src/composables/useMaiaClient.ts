import type { BoardMoveInput } from "../lib/maia/position";
import type { MaiaSettings } from "../lib/maia/settings";
import type { MaiaWorkerRequest, MaiaWorkerResponse } from "../workers/maia.worker";

export type MaiaClient = {
	ready: () => Promise<void>;
	move: (request: { fen: string; settings: MaiaSettings }) => Promise<BoardMoveInput | undefined>;
	dispose: () => void;
};

// Small promise-based pipe to the Maia worker. The worker is created lazily on the first
// continuation, so opening practice never downloads the model or spawns the runtime.
export function createMaiaClient(): MaiaClient {
	let worker: Worker | undefined;
	let post: ((data: MaiaWorkerRequest) => void) | undefined;
	let readyPromise: Promise<void> | undefined;
	let nextId = 1;

	const pendingMoves = new Map<
		number,
		{
			resolve: (move: BoardMoveInput | undefined) => void;
			reject: (error: Error) => void;
		}
	>();
	let readyResolve: (() => void) | undefined;
	let readyReject: ((error: Error) => void) | undefined;

	function failAll(message: string) {
		const error = new Error(message);
		readyReject?.(error);
		readyResolve = undefined;
		readyReject = undefined;
		readyPromise = undefined;

		for (const entry of pendingMoves.values()) entry.reject(error);
		pendingMoves.clear();

		worker?.terminate();
		worker = undefined;
		post = undefined;
	}

	function ensureWorker(): Worker {
		if (worker) return worker;

		const created = new Worker(new URL("../workers/maia.worker.ts", import.meta.url), {
			type: "module",
		});
		worker = created;
		// Worker.postMessage has no targetOrigin parameter (unlike Window.postMessage).
		post = created.postMessage.bind(created);

		created.addEventListener("message", (event: MessageEvent<MaiaWorkerResponse>) => {
			const data = event.data;

			if (data.type === "ready") {
				readyResolve?.();
				readyResolve = undefined;
				readyReject = undefined;
				return;
			}

			if (data.type === "error") {
				if (data.id === undefined) {
					failAll(data.message);
					return;
				}
				pendingMoves.get(data.id)?.reject(new Error(data.message));
				pendingMoves.delete(data.id);
				return;
			}

			pendingMoves.get(data.id)?.resolve(data.move);
			pendingMoves.delete(data.id);
		});

		created.addEventListener("error", () => failAll("Maia worker error"));

		return created;
	}

	function ready(): Promise<void> {
		if (readyPromise) return readyPromise;

		ensureWorker();
		readyPromise = new Promise<void>((resolve, reject) => {
			readyResolve = resolve;
			readyReject = reject;
			post?.({ type: "ready" } satisfies MaiaWorkerRequest);
		});

		return readyPromise;
	}

	return {
		ready,
		async move({ fen, settings }) {
			await ready();
			const send = post;
			const id = nextId++;

			return new Promise<BoardMoveInput | undefined>((resolve, reject) => {
				pendingMoves.set(id, { resolve, reject });
				send?.({ type: "move", id, fen, settings } satisfies MaiaWorkerRequest);
			});
		},
		dispose() {
			worker?.terminate();
			worker = undefined;
			failAll("Maia client disposed");
		},
	};
}
