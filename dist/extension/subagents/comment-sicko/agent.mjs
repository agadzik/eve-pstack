import { fileURLToPath as __eveFileURLToPath } from "node:url";
import { dirname as __eveDirname } from "node:path";
import { createRequire as __eveCreateRequire } from "node:module";
const __filename = __eveFileURLToPath(import.meta.url);
__eveDirname(__filename);
__eveCreateRequire(import.meta.url);
import { defineAgent } from "eve";
var agent_default = defineAgent({
	description: "A deranged comment-hater that savors deletion and condemns workaround code.",
	model: "anthropic/claude-opus-5.5",
	reasoning: "medium"
});
export { agent_default as default };
