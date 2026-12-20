import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { CustomEditor, stripFrontmatter, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { fuzzyFilter, type AutocompleteProvider } from "@earendil-works/pi-tui";

// Leave command arguments and shell input to Pi, including their path completions.
function acceptsSkills(text: string): boolean {
	return !/^[!\/]/.test(text) || text.startsWith("/skill:");
}

// Scan once, ignoring quoted text, escaped characters and Markdown code.
function* mentions(text: string) {
	let ticks = 0;
	let fence = "";
	let quoted = false;
	for (let i = 0; i < text.length;) {
		const lineStart = i === 0 || text[i - 1] === "\n";
		if (lineStart && !ticks && !quoted) {
			const match = text.slice(i).match(/^ {0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/);
			if (match) {
				const delimiter = match[1];
				if (!fence) fence = delimiter;
				else if (delimiter[0] === fence[0] && delimiter.length >= fence.length && match[0].trim() === delimiter) fence = "";
				i += match[0].length;
				continue;
			}
		}
		if (!fence && text[i] === "\\") { i += 2; continue; }
		if (!fence && !ticks && text[i] === '"') { quoted = !quoted; i++; continue; }
		if (!fence && !quoted && text[i] === "`") {
			let j = i;
			while (text[j] === "`") j++;
			const count = j - i;
			if (!ticks) ticks = count;
			else if (ticks === count) ticks = 0;
			i = j;
			continue;
		}
		if (!fence && !ticks && !quoted && text[i] === "/" && (!i || /\s/.test(text[i - 1]))) {
			yield i;
		}
		i++;
	}
}

function token(lines: string[], line: number, col: number): string | undefined {
	const head = lines[line].slice(0, col);
	const match = head.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
	if (!match || !acceptsSkills(lines[0])) return;
	const before = [...lines.slice(0, line), head].join("\n");
	const start = before.length - match[1].length - 1;
	if (!before.slice(0, start).trim()) return;
	for (const index of mentions(before)) {
		if (index === start) return match[1];
	}
}

export default function (pi: ExtensionAPI): void {
	const skills = () => pi.getCommands().filter((command) => command.source === "skill" && /^skill:[\w-]+$/.test(command.name));
	const suggestions = (query: string) => fuzzyFilter(skills(), query, (skill) => skill.name.slice(6)).map((skill) => ({
		inlineSkill: true, value: `/${skill.name}`, label: skill.name.slice(6), description: skill.description,
	}));

	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui") return;
		ctx.ui.addAutocompleteProvider((current): AutocompleteProvider => ({
			triggerCharacters: current.triggerCharacters,
			async getSuggestions(lines, line, col, options) {
				const query = token(lines, line, col);
				if (query === undefined) return current.getSuggestions(lines, line, col, options);
				const items = suggestions(query);
				return items.length ? { items, prefix: `/${query}` } : current.getSuggestions(lines, line, col, options);
			},
			applyCompletion(lines, line, col, item, prefix) {
				if (!("inlineSkill" in item)) return current.applyCompletion(lines, line, col, item, prefix);
				// Tab can arrive in the same batch as the last letters, before Pi refreshes the menu.
				const query = token(lines, line, col);
				const unchanged = { lines, cursorLine: line, cursorCol: col };
				if (query === undefined) return unchanged;
				const selected = prefix === `/${query}` ? item : suggestions(query)[0];
				if (!selected) return unchanged;
				const result = [...lines];
				const suffix = lines[line].slice(col);
				const insertion = selected.value + (/^(?:\s|[.,!?;:)\]}]+(?:\s|$))/.test(suffix) ? "" : " ");
				const start = col - query.length - 1;
				result[line] = lines[line].slice(0, start) + insertion + suffix;
				return { lines: result, cursorLine: line, cursorCol: start + insertion.length };
			},
			shouldTriggerFileCompletion: (lines, line, col) => current.shouldTriggerFileCompletion?.(lines, line, col) ?? true,
		}));

		const previous = ctx.ui.getEditorComponent();
		ctx.ui.setEditorComponent((tui, theme, kb) => {
			const editor = previous ? previous(tui, theme, kb) : new CustomEditor(tui, theme, kb, { embedWorkingStatus: true });
			// Pi 1.10 filters slash out of provider triggerCharacters. Keep its normal editor and menu.
			const internal = editor as {
				getCursor?: () => { line: number; col: number };
				getLines?: () => string[];
				isShowingAutocomplete?: () => boolean;
				tryTriggerAutocomplete?: () => void;
				requestAutocomplete?: (options: { force: boolean; explicitTab: boolean }) => void;
			};
			const handleInput = editor.handleInput.bind(editor);
			editor.handleInput = (data) => {
				handleInput(data);
				if (!/^[\w/\x7f-]$/.test(data) || internal.isShowingAutocomplete?.() || !internal.getCursor || !internal.getLines) return;
				const cursor = internal.getCursor();
				if (token(internal.getLines(), cursor.line, cursor.col) === undefined) return;
				if (internal.tryTriggerAutocomplete) internal.tryTriggerAutocomplete();
				else internal.requestAutocomplete?.({ force: false, explicitTab: false });
			};
			return editor;
		});
	});

	pi.on("input", (event, ctx) => {
		const { text } = event;
		if (ctx.mode !== "tui" || event.source !== "interactive" || !text.includes("/skill:") || !acceptsSkills(text)) return;
		const registry = new Map(skills().map((skill) => [skill.name.slice(6), skill.sourceInfo.path]));
		const names = new Set<string>();
		let inline = false;
		for (const index of mentions(text)) {
			const match = text.slice(index).match(/^\/skill:([\w-]+)(?=$|\s|[.,!?;:)\]}]+(?:\s|$))/);
			if (!match || !registry.has(match[1])) continue;
			names.add(match[1]);
			if (index > 0) inline = true;
		}
		if (!inline) return; // A lone leading skill stays native.
		try {
			const blocks = [...names].map((name) => {
				const path = registry.get(name)!;
				const body = stripFrontmatter(readFileSync(path, "utf8")).trim();
				return `<skill name="${name}" location="${path}">\nReferences are relative to ${dirname(path)}.\n\n${body}\n</skill>`;
			});
			// Pi splits the collapsible skill header from the user text at </skill> followed by a blank line.
			return { action: "transform", text: `${blocks.join("\n")}\n\n${text}`, images: event.images };
		} catch (error) {
			ctx.ui.notify(`Could not load inline skill: ${error instanceof Error ? error.message : String(error)}`, "error");
			return { action: "handled" as const };
		}
	});
}
