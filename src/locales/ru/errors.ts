export default {
	errors: {
		pasteStudyUrl: "Вставьте ссылку на студию Lichess или её 8-символьный ID",
		onlyLichess: "Поддерживаются только студии Lichess",
		invalidStudyUrl: "Похоже, это не ссылка на студию Lichess",
		lichessAuthFailed:
			"Не удалось авторизоваться на Lichess. Подключите Lichess заново для приватных студий",
		studyNotFound:
			"Студия не найдена. Проверьте ссылку или подключите Lichess для приватных студий",
		lichessHttp: "Не удалось получить студию с Lichess (HTTP {status})",
		studyNoChapters: "В этой студии нет глав",
		unknownMove: "Не удалось разобрать ход «{move}» в этой главе",
		fallbackChapter: "Глава {number}",
		defaultStudyTitle: "Студия Lichess {id}",
		networkError: "Не удалось связаться с Lichess. Проверьте соединение и доступ к студии.",
		importFailed: "Не удалось импортировать эту студию.",
		syncFailed: "Не удалось синхронизировать эту студию",
		signInStartFailed: "Не удалось начать вход через Lichess",
		signInCompleteFailed: "Не удалось завершить вход через Lichess",
		signInCancelled: "Вход через Lichess отменён",
		signInFailed: "Lichess не смог выполнить вход",
		signInUnverified: "Не удалось проверить вход через Lichess. Попробуйте ещё раз",
		tokenHttp: "Lichess не смог завершить вход (HTTP {status})",
		invalidToken: "Lichess вернул некорректный токен доступа",
		syncNetwork: "Сервер синхронизации недоступен. Прогресс сохранён в этом браузере.",
		syncHttp: "Сервер синхронизации ответил HTTP {status}",
		syncLoginFailed: "Не удалось войти в синхронизацию",
		studyListAuth:
			"Вход в Lichess истёк. Подключите Lichess заново, чтобы увидеть приватные студии.",
	},
};
