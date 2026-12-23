import type * as web from "onnxruntime-web/wasm";

export type MaiaSession = {
	ready: () => Promise<void>;
	run: (input: { tokens: Float32Array; elo: number }) => Promise<Float32Array>;
};

type Ort = Pick<typeof web, "InferenceSession" | "Tensor">;
type SessionOptions = Parameters<Ort["InferenceSession"]["create"]>[1];
export type MaiaRuntime = () => Promise<{ ort: Ort; options?: SessionOptions }>;

// Folding the int8 `DequantizeLinear` nodes once at load cuts a move from ~160 ms to ~110 ms.
export const MAIA_SESSION_OPTIONS = { extra: { session: { disable_quant_qdq: "1" } } };

// Wasm-only build (default bundle carries WebGPU too) and one thread: multi-threading would
// require a cross-origin-isolated page, which GitHub Pages does not provide.
export const webRuntime: MaiaRuntime = async () => {
	const ort = await import("onnxruntime-web/wasm");
	ort.env.wasm.numThreads = 1;
	return { ort };
};

export function createMaiaSession({
	load,
	runtime = webRuntime,
}: {
	load: () => Promise<Uint8Array>;
	runtime?: MaiaRuntime;
}): MaiaSession {
	let opened: ReturnType<typeof open> | undefined;
	const start = () => (opened ??= open({ load, runtime }));

	return {
		async ready() {
			await start();
		},
		async run({ tokens, elo }) {
			const { ort, session } = await start();
			// Official `Elo` sets both SelfElo and OppoElo: the model was conditioned on games where
			// both players averaged this rating, which keeps the prior natural and predictable.
			const rating = new ort.Tensor("float32", Float32Array.of(elo), [1]);
			const output = await session.run({
				tokens: new ort.Tensor("float32", tokens, [1, 64, 12]),
				elo_self: rating,
				elo_oppo: rating,
			});

			return output.logits_move.data as Float32Array;
		},
	};
}

async function open({ load, runtime }: { load: () => Promise<Uint8Array>; runtime: MaiaRuntime }) {
	const { ort, options } = await runtime();
	const session = await ort.InferenceSession.create(await load(), {
		...MAIA_SESSION_OPTIONS,
		...options,
	});

	return { ort, session };
}
