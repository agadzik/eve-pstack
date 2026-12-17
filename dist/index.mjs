import { fileURLToPath as __eveFileURLToPath } from "node:url";
import { dirname as __eveDirname } from "node:path";
import { createRequire as __eveCreateRequire } from "node:module";
const __filename = __eveFileURLToPath(import.meta.url);
__eveDirname(__filename);
__eveCreateRequire(import.meta.url);
import extension_default from "./extension/extension.mjs";
const _extUrl = typeof import.meta.url === "string" ? new URL("./extension", import.meta.url) : void 0;
const _extRoot = _extUrl?.protocol === "file:" ? decodeURIComponent(_extUrl.pathname).replace(/^\/([A-Za-z]:\/)/, "$1") : void 0;
if (_extRoot !== void 0 && (typeof extension_default === "function" || typeof extension_default === "object" && extension_default !== null)) Object.defineProperty(extension_default, Symbol.for("eve.extension-source-root"), {
	configurable: true,
	enumerable: false,
	value: _extRoot
});
var barrels_default = extension_default;
export { barrels_default as default, extension_default as eve_pstack };
