import type { RemoteReset } from "./sync-types";

export type WithSeq<T> = T & { seq: number };

export function stripSeq<T>({ seq: _seq, ...rest }: WithSeq<T>): T {
	return rest as T;
}

export function coveringReset(resets: RemoteReset[], cardKey: string): number | undefined {
	let found: number | undefined;
	for (const reset of resets) {
		if (!cardKey.startsWith(reset.prefix)) continue;
		found = found === undefined ? reset.resetAt : Math.max(found, reset.resetAt);
	}
	return found;
}
