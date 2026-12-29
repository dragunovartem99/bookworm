export async function fetchLichessUsername({
	accessToken,
}: {
	accessToken: string;
}): Promise<string> {
	const response = await fetch("https://lichess.org/api/account", {
		cache: "no-store",
		headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
	});

	if (!response.ok) throw new Error(`Lichess account HTTP ${response.status}`);
	const body = (await response.json()) as { username?: unknown };
	return typeof body.username === "string" && body.username ? body.username : "";
}
