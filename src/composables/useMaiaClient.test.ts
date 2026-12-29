import { afterEach, describe, expect, it, vi } from "vitest";

import { maiaSettingsFor } from "../lib/maia/settings";
import type { MaiaWorkerRequest, MaiaWorkerResponse } from "../workers/maia.worker";
import { createMaiaClient } from "./useMaiaClient";

class FakeWorker {
	static instances: FakeWorker[] = [];
	postMessage = vi.fn<(data: MaiaWorkerRequest) => void>();
	terminate = vi.fn<() => void>();
	private messages: ((event: MessageEvent<MaiaWorkerResponse>) => void)[] = [];
	private errors: (() => void)[] = [];

	constructor() {
		FakeWorker.instances.push(this);
	}

	addEventListener(type: string, listener: (event: MessageEvent<MaiaWorkerResponse>) => void) {
		if (type === "message") this.messages.push(listener);
		else this.errors.push(() => listener({} as MessageEvent<MaiaWorkerResponse>));
	}

	emit(data: MaiaWorkerResponse) {
		for (const listener of this.messages)
			listener({ data } as MessageEvent<MaiaWorkerResponse>);
	}
}

afterEach(() => {
	FakeWorker.instances = [];
	vi.unstubAllGlobals();
});

describe("Maia worker client", () => {
	it("lazily creates one worker and correlates move responses", async () => {
		vi.stubGlobal("Worker", FakeWorker);
		const client = createMaiaClient();
		expect(FakeWorker.instances).toHaveLength(0);

		const firstReady = client.ready();
		const secondReady = client.ready();
		const worker = FakeWorker.instances[0]!;
		expect(secondReady).toBe(firstReady);
		expect(worker.postMessage).toHaveBeenCalledWith({ type: "ready" });

		worker.emit({ type: "ready" });
		await firstReady;
		const moving = client.move({ fen: "fen", settings: maiaSettingsFor(1500) });
		await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2));
		expect(worker.postMessage).toHaveBeenLastCalledWith({
			type: "move",
			id: 1,
			fen: "fen",
			settings: maiaSettingsFor(1500),
		});

		worker.emit({ type: "move", id: 1, move: { from: "e7", to: "e5" } });
		await expect(moving).resolves.toEqual({ from: "e7", to: "e5" });
		client.dispose();
		expect(worker.terminate).toHaveBeenCalledOnce();
	});

	it("rejects only the failed move without terminating the worker", async () => {
		vi.stubGlobal("Worker", FakeWorker);
		const client = createMaiaClient();
		const ready = client.ready();
		const worker = FakeWorker.instances[0]!;
		worker.emit({ type: "ready" });
		await ready;
		const moving = client.move({ fen: "fen", settings: maiaSettingsFor(1500) });
		await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2));

		worker.emit({ type: "error", id: 1, message: "illegal position" });

		await expect(moving).rejects.toThrow("illegal position");
		expect(worker.terminate).not.toHaveBeenCalled();
		client.dispose();
	});

	it("rejects readiness on worker failure and recreates the worker", async () => {
		vi.stubGlobal("Worker", FakeWorker);
		const client = createMaiaClient();
		const ready = client.ready();
		const failedWorker = FakeWorker.instances[0]!;

		failedWorker.emit({ type: "error", message: "model unavailable" });

		await expect(ready).rejects.toThrow("model unavailable");
		expect(failedWorker.terminate).toHaveBeenCalledOnce();
		const recreated = client.ready();
		expect(FakeWorker.instances).toHaveLength(2);
		client.dispose();
		await expect(recreated).rejects.toThrow("Maia client disposed");
	});
});
