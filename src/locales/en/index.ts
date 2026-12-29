import common from "./common";
import errors from "./errors";
import landing from "./landing";
import panel from "./panel";
import study from "./study";
import sync from "./sync";
import training from "./training";

export default {
	...common,
	...landing,
	...study,
	...sync,
	...training,
	...panel,
	...errors,
};
