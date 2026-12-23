import type { Messages } from "../types";
import common from "./common";
import errors from "./errors";
import landing from "./landing";
import panel from "./panel";
import study from "./study";
import training from "./training";

const ru: Messages = {
	...common,
	...landing,
	...study,
	...training,
	...panel,
	...errors,
};

export default ru;
