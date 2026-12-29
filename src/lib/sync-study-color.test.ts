import { describe, expect, it } from "vitest";

import { upsertLocalStudies } from "./study-edits";
import { updateLocalStudyColor } from "./study-updates";
import { makeSyncClient, testStudy } from "./sync-test-client";
import { createSyncTestServer } from "./sync-test-server";

const t0 = Date.parse("2026-12-29T09:00:00Z");
const t1 = Date.parse("2026-12-29T10:00:00Z");

describe("per-study orientation sync", () => {
	it("syncs orientation by study LWW and keeps it on PGN refresh", async () => {
		const server = createSyncTestServer();
		const a = makeSyncClient(server);
		a.current = upsertLocalStudies({
			...a.current,
			incoming: [testStudy("study001")],
			now: t0,
		});
		expect(a.current.state.studies[0]?.color).toBe("white");
		expect(a.current.outbox.studies.study001?.value.color).toBe("white");
		await a.sync();

		a.current = updateLocalStudyColor({
			...a.current,
			studyId: "study001",
			color: "black",
			now: t1,
		});
		await a.sync();

		// Explicit PGN re-import must not reset the chosen orientation to white.
		a.current = upsertLocalStudies({
			...a.current,
			incoming: [testStudy("study001", "Renamed")],
			now: t1 + 60_000,
		});
		expect(a.current.state.studies[0]).toMatchObject({ color: "black", title: "Renamed" });
		expect(a.current.outbox.studies.study001?.value.color).toBe("black");
		await a.sync();

		const b = makeSyncClient(server);
		const result = await b.sync();
		expect(result.fetchStudies[0]).toMatchObject({ studyId: "study001", color: "black" });
		expect(result.fetchStudies[0]?.title).toBe("Renamed");

		// If B already has the study locally, remote color updates its stored study too.
		const localB = makeSyncClient(server);
		localB.current = upsertLocalStudies({
			...localB.current,
			incoming: [testStudy("study001")],
			now: t0,
		});
		await localB.sync(); // server has newer black -> local gets server winner
		expect(localB.current.state.studies[0]?.color).toBe("black");
	});

	it("does not re-push study color when orientation merely follows stored study color", () => {
		const base = upsertLocalStudies({
			state: makeSyncClient(createSyncTestServer()).current.state,
			outbox: makeSyncClient(createSyncTestServer()).current.outbox,
			incoming: [testStudy("study001")],
			now: t0,
		});
		const updated = updateLocalStudyColor({
			...base,
			studyId: "study001",
			color: "black",
			now: t1,
		});
		expect(updated.state.preferences.color).toBe("black");
		expect(updated.outbox.studies.study001?.value).toMatchObject({
			color: "black",
			title: "Sicilian",
			deleted: false,
			updatedAt: t1,
		});
	});
});
