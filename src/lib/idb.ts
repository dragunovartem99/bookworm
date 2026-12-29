export function txComplete(tx: IDBTransaction): Promise<void> {
	return new Promise((resolve, reject) => {
		tx.addEventListener("complete", () => resolve(), { once: true });
		const fail = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
		tx.addEventListener("abort", fail, { once: true });
		tx.addEventListener("error", fail, { once: true });
	});
}
