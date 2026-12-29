import { onScopeDispose, ref } from "vue";
import type { Ref } from "vue";

import { i18n } from "../i18n";
import { createSessionWithLichess, fetchServerLichessToken } from "../lib/sync-api";
import { setLichessTokenOwner } from "../lib/user-storage";
import type { useCloudSession } from "./useCloudSession";

type CloudSession = ReturnType<typeof useCloudSession>;

export function useAccountAuth(options: {
	cloud: CloudSession;
	lichessAccessToken: Ref<string>;
	connectLichess: () => Promise<void>;
	switchLocalUser: (nextUserId: string | null) => void;
	syncNow: () => Promise<void>;
}) {
	const accountError = ref("");
	let exchanging = false;
	let authGeneration = 0;
	onScopeDispose(() => authGeneration++);

	async function exchangeToken(accessToken: string) {
		if (exchanging || options.cloud.sessionToken.value || !accessToken) return;
		exchanging = true;
		accountError.value = "";
		const generation = authGeneration;

		try {
			const session = await createSessionWithLichess({ lichessToken: accessToken });
			if (
				generation !== authGeneration ||
				options.cloud.sessionToken.value ||
				options.lichessAccessToken.value !== accessToken
			)
				return;
			// Switch folders before adopting the session to keep accounts isolated.
			options.switchLocalUser(session.user.id);
			options.cloud.adoptSession(session);
			options.lichessAccessToken.value = accessToken;
			setLichessTokenOwner(session.user.id);
			void options.syncNow();
		} catch (caught) {
			if (generation !== authGeneration) return;
			accountError.value =
				caught instanceof Error ? caught.message : i18n.global.t("errors.syncLoginFailed");
		} finally {
			exchanging = false;
		}
	}

	async function restoreCloudAccess() {
		if (!options.cloud.signedIn.value || !options.cloud.user.value) return;
		const generation = authGeneration;
		const sessionToken = options.cloud.sessionToken.value;
		const userId = options.cloud.user.value.id;
		setLichessTokenOwner(userId);
		if (!options.lichessAccessToken.value) {
			try {
				const accessToken = await fetchServerLichessToken({ sessionToken });
				if (
					generation !== authGeneration ||
					options.cloud.sessionToken.value !== sessionToken ||
					options.cloud.user.value?.id !== userId ||
					options.lichessAccessToken.value
				)
					return;
				options.lichessAccessToken.value = accessToken;
			} catch {
				// Public studies still sync without a Lichess token.
			}
		}
		if (generation !== authGeneration) return;
		void options.syncNow();
	}

	async function signIn() {
		accountError.value = "";
		if (options.cloud.sessionToken.value) return options.syncNow();
		if (options.lichessAccessToken.value) {
			await exchangeToken(options.lichessAccessToken.value);
			return;
		}
		await options.connectLichess();
	}

	function signOut() {
		authGeneration++;
		options.cloud.signOut();
		options.switchLocalUser(null);
		accountError.value = "";
	}

	return { accountError, restoreCloudAccess, signIn, signOut };
}
