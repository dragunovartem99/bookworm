import type * as web from "onnxruntime-web/wasm";
import { describe, expect, it, vi } from "vitest";

import { createMaiaSession } from "./session";
import type { MaiaRuntime } from "./session";

class Tensor {
	constructor(
		readonly type: string,
		readonly data: Float32Array,
		readonly dims: number[]
	) {}
}

describe("Maia inference session", () => {
	it("opens once and supplies tokens and both Elo inputs", async () => {
		const run = vi.fn<
			(inputs: Record<string, unknown>) => Promise<{
				logits_move: { data: Float32Array };
			}>
		>(() => Promise.resolve({ logits_move: { data: Float32Array.of(0.25) } }));
		const create = vi.fn<
			(bytes: Uint8Array, options?: unknown) => Promise<{ run: typeof run }>
		>(() => Promise.resolve({ run }));
		const runtime: MaiaRuntime = () =>
			Promise.resolve({
				ort: { Tensor, InferenceSession: { create } } as unknown as Pick<
					typeof web,
					"InferenceSession" | "Tensor"
				>,
			});
		const load = vi.fn<() => Promise<Uint8Array>>(() => Promise.resolve(Uint8Array.of(1, 2)));
		const session = createMaiaSession({ load, runtime });

		await Promise.all([session.ready(), session.ready()]);
		const output = await session.run({ tokens: Float32Array.of(7), elo: 1500 });

		expect([...output]).toEqual([0.25]);
		expect(create).toHaveBeenCalledOnce();
		expect(load).toHaveBeenCalledOnce();
		const inputs = run.mock.calls[0]![0];
		expect(inputs.tokens).toBeInstanceOf(Tensor);
		expect(inputs.elo_self).toBe(inputs.elo_oppo);
		expect((inputs.elo_self as Tensor).data).toEqual(Float32Array.of(1500));
	});
});
