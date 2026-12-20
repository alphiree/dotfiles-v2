import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = process.env.PI_PACKAGE_ROOT;
assert.ok(root, "Set PI_PACKAGE_ROOT to the installed pi-coding-agent package directory");
const require = createRequire(`${root}/package.json`);
const { createJiti } = require("jiti");
const jiti = createJiti(import.meta.url, { alias: {
  "@earendil-works/pi-coding-agent": root,
  "@earendil-works/pi-tui": `${root}/node_modules/@earendil-works/pi-tui`,
} });
const { default: extension } = await jiti.import("./index.ts");
const handlers = {};
const registry = ["alpha-test", "beta-test"].map((name) => ({ name: `skill:${name}`, source: "skill", sourceInfo: { path: fileURLToPath(import.meta.url) } }));
extension({ on: (name, handler) => { handlers[name] = handler; }, getCommands: () => registry });
const context = { mode: "tui", ui: { notify: () => {} } };
const input = (text, images) => handlers.input({ source: "interactive", text, images }, context);
const images = [{ type: "image", data: "x", mimeType: "image/png" }];
const result = input("Use /skill:alpha-test and /skill:beta-test and /skill:alpha-test", images);
assert.equal(result.action, "transform");
assert.equal((result.text.match(/^<skill name="alpha-test"/gm) ?? []).length, 1);
assert.equal((result.text.match(/^<skill name="beta-test"/gm) ?? []).length, 1);
assert.equal(result.images, images);
const mixed = input("/skill:alpha-test and /skill:beta-test.");
assert.match(mixed.text, /^<skill name="alpha-test"/);
assert.match(mixed.text, /\n<skill name="beta-test"/);
for (const text of [
  "/skill:alpha-test", "/model /skill:alpha-test", "!echo /skill:alpha-test",
  "literal `use /skill:alpha-test now`", 'literal "use /skill:alpha-test now"',
  "```\n/skill:alpha-test\n```", "path /skill:alpha-test/file", "path /skill:alpha-test.js",
  "use /skill:unknown", "url https://example.org/skill:alpha-test", "Use /alpha-test",
]) assert.equal(input(text), undefined, text);
assert.equal(handlers.input({ source: "extension", text: "Use /skill:alpha-test" }, context), undefined);
let factory;
const ui = { addAutocompleteProvider: (f) => { factory = f; }, getEditorComponent: () => undefined, setEditorComponent: () => {} };
handlers.session_start({}, { mode: "tui", ui });
const fallback = { getSuggestions: async () => null, applyCompletion: () => { throw new Error("fallback"); } };
const provider = factory(fallback);
const suggestions = await provider.getSuggestions(["Use /at"], 0, 7, { signal: new AbortController().signal });
assert.equal(suggestions.items[0].value, "/skill:alpha-test");
const completed = provider.applyCompletion(["Use /at now"], 0, 7, suggestions.items[0], suggestions.prefix);
assert.equal(completed.lines[0], "Use /skill:alpha-test now");
const end = provider.applyCompletion(["Use /at"], 0, 7, suggestions.items[0], suggestions.prefix);
assert.equal(end.lines[0], "Use /skill:alpha-test ");
assert.equal(end.cursorCol, end.lines[0].length);
const middle = provider.applyCompletion(["Use /atnow"], 0, 7, suggestions.items[0], suggestions.prefix);
assert.equal(middle.lines[0], "Use /skill:alpha-test now");
const batch = provider.applyCompletion(["Use /bt"], 0, 7, suggestions.items[0], "/");
assert.equal(batch.lines[0], "Use /skill:beta-test ");
const stale = provider.applyCompletion(["Use / "], 0, 6, suggestions.items[0], "/");
assert.equal(stale.lines[0], "Use / ");
assert.equal(await provider.getSuggestions(["/at"], 0, 3, { signal: new AbortController().signal }), null);
let editorFactory;
let text = "Use ";
let triggered = 0;
const editor = {
  getText: () => text,
  getLines: () => [text],
  getCursor: () => ({ line: 0, col: text.length }),
  tryTriggerAutocomplete: () => { triggered++; },
  handleInput: (data) => { text += data; },
};
handlers.session_start({}, { mode: "tui", ui: {
  addAutocompleteProvider: () => {},
  getEditorComponent: () => () => editor,
  setEditorComponent: (f) => { editorFactory = f; },
} });
editorFactory({}, {}, {});
editor.handleInput("/");
assert.equal(triggered, 1);
editor.handleInput("at"); // Pasted input does not open the menu.
assert.equal(triggered, 1);
console.log("inline-skills tests passed");
