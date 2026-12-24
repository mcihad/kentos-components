/*
 * A small syntax highlighter for code shown in the UI (stack trace context,
 * snippets, payloads). It is not a parser: it splits text into comments,
 * strings, numbers, keywords, literals and the rest, which is enough to make
 * code easy to scan without shipping a grammar library. Tokens never span
 * lines, so callers can render line by line (block comments and multi-line
 * strings are coloured per line, as far as they can tell).
 */

export type TokenKind = "comment" | "string" | "number" | "keyword" | "literal" | "type" | "plain";
export type Token = { kind: TokenKind; text: string };
export type Language =
  | "plain"
  | "js"
  | "ts"
  | "json"
  | "csharp"
  | "python"
  | "bash"
  | "go"
  | "sql"
  | "dart"
  | "java"
  | "kotlin"
  | "rust"
  | "yaml"
  | "ini"
  | "xml"
  | "http";

/** Languages read as keys, values and markup instead of keywords. */
type Markup = "plain" | "json" | "yaml" | "ini" | "xml" | "http";

const keywords: Record<Exclude<Language, Markup>, string> = {
  js: "async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while with yield",
  ts: "abstract as async await break case catch class const continue declare default delete do else enum export extends finally for from function if implements import in infer instanceof interface keyof let namespace new of private protected public readonly return satisfies static super switch this throw try type typeof var void while yield",
  csharp:
    "abstract as async await base break case catch class const continue default delegate do else enum event explicit extern finally fixed for foreach get goto if implicit in init interface internal is lock namespace new operator out override params private protected public readonly record ref return sealed set sizeof static struct switch this throw try typeof unchecked unsafe using var virtual void volatile when where while yield",
  python:
    "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield",
  bash: "case do done elif else esac export fi for function if in local return then until while",
  go: "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var",
  sql: "add all alter and as asc between by case create delete desc distinct drop else end exists from group having in index inner insert into is join left like limit not null offset on or order outer primary references right select set table then union update values when where with",
  dart: "abstract as assert async await base break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory final finally for get hide if implements import in interface is late library mixin new on operator part required rethrow return sealed set show static super switch sync this throw try typedef var void when while with yield",
  java: "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package permits private protected public record return sealed short static strictfp super switch synchronized this throw throws transient try var void volatile while yield",
  kotlin:
    "abstract actual annotation as break by catch class companion const constructor continue crossinline data do else enum expect external final finally for fun get if import in infix init inline inner interface internal is lateinit noinline object open operator out override package private protected public reified return sealed set super suspend tailrec this throw try typealias val var vararg when where while",
  rust: "as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self static struct super trait type unsafe use where while",
};

const literals = new Set(["true", "false", "null", "undefined", "nil", "None", "True", "False", "NaN"]);

const keywordSets = new Map<Language, Set<string>>();
function keywordSet(lang: Language): Set<string> {
  let set = keywordSets.get(lang);
  if (!set) {
    const list = lang in keywords ? keywords[lang as keyof typeof keywords] : "";
    set = new Set(lang === "sql" ? list.split(" ").flatMap((k) => [k, k.toUpperCase()]) : list.split(" "));
    keywordSets.set(lang, set);
  }
  return set;
}

/** Maps file extensions and common names to a Language. */
export function languageOf(name: string | undefined | null): Language {
  const ext = (name ?? "").toLowerCase().split(/[./]/).pop() ?? "";
  switch (ext) {
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
    case "javascript":
      return "js";
    case "ts":
    case "tsx":
    case "typescript":
      return "ts";
    case "json":
      return "json";
    case "cs":
    case "c#":
    case "csharp":
      return "csharp";
    case "py":
    case "python":
      return "python";
    case "sh":
    case "bash":
    case "zsh":
    case "shell":
      return "bash";
    case "go":
    case "golang":
      return "go";
    case "sql":
      return "sql";
    case "dart":
      return "dart";
    case "java":
      return "java";
    case "kt":
    case "kts":
    case "kotlin":
      return "kotlin";
    case "rs":
    case "rust":
      return "rust";
    case "yml":
    case "yaml":
      return "yaml";
    case "ini":
    case "env":
    case "conf":
    case "toml":
    case "nginx":
    case "properties":
      return "ini";
    case "xml":
    case "html":
    case "svg":
    case "csproj":
    case "plist":
      return "xml";
    case "http":
      return "http";
    default:
      return "plain";
  }
}

const lineComment: Partial<Record<Language, string>> = {
  js: "//",
  ts: "//",
  csharp: "//",
  go: "//",
  python: "#",
  bash: "#",
  sql: "--",
  dart: "//",
  java: "//",
  kotlin: "//",
  rust: "//",
  yaml: "#",
  ini: "#",
};

const cBlock = ["/*", "*/"] as const;
const blockComments: Partial<Record<Language, readonly [open: string, close: string]>> = {
  js: cBlock,
  ts: cBlock,
  csharp: cBlock,
  go: cBlock,
  sql: cBlock,
  dart: cBlock,
  java: cBlock,
  kotlin: cBlock,
  rust: cBlock,
  xml: ["<!--", "-->"],
};

// A key and what ends it: "name: value", "- name: value", "NAME=value", "[section]".
const keyOf: Partial<Record<Language, RegExp>> = {
  yaml: /^(\s*(?:-\s+)*)([\w$./-]+|"[^"]*"|'[^']*')(?=\s*:(?:\s|$))/,
  ini: /^(\s*(?:export\s+)?)([\w$.-]+(?=\s*=)|\[[^\]]*\])/,
};

/** Where a "#" starts a comment rather than sitting inside a value (a colour, an address). */
function startsComment(line: string, i: number, mark: string): boolean {
  return line.startsWith(mark, i) && (mark !== "#" || i === 0 || /\s/.test(line.charAt(i - 1)));
}

// Where a capital letter is a word like any other, not the name of a type.
const untyped = new Set<Language>(["bash", "sql", "yaml", "ini", "xml"]);

/** Splits one line into tokens; `inBlock` carries an open block comment from the previous line. */
function tokenizeLine(line: string, lang: Language, inBlock: boolean): { tokens: Token[]; inBlock: boolean } {
  const tokens: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const last = tokens.at(-1);
    if (last && last.kind === kind) last.text += text;
    else tokens.push({ kind, text });
  };
  if (lang === "plain") return { tokens: [{ kind: "plain", text: line }], inBlock: false };
  const kw = keywordSet(lang);
  const comment = lineComment[lang];
  const [open, close] = blockComments[lang] ?? [];
  let i = 0;
  if (inBlock && close) {
    const end = line.indexOf(close);
    if (end < 0) return { tokens: [{ kind: "comment", text: line }], inBlock: true };
    push("comment", line.slice(0, end + close.length));
    i = end + close.length;
    inBlock = false;
  }
  const key = keyOf[lang]?.exec(line);
  if (key) {
    // Both groups always take part in a match; push skips empty text.
    push("plain", key[1] ?? "");
    push("type", key[2] ?? "");
    i = key[0].length;
  }
  // XML: quotes and names only mean something between "<" and ">".
  let inTag = lang !== "xml";
  while (i < line.length) {
    const rest = line.slice(i);
    const ch = line.charAt(i);
    if (comment && startsComment(line, i, comment)) {
      push("comment", rest);
      break;
    }
    if (open && close && rest.startsWith(open)) {
      const end = line.indexOf(close, i + open.length);
      if (end < 0) {
        push("comment", rest);
        inBlock = true;
        break;
      }
      push("comment", line.slice(i, end + close.length));
      i = end + close.length;
      continue;
    }
    if (lang === "xml") {
      const tag = /^<[/?!]?[\w:.-]*/.exec(rest);
      if (tag) {
        push("keyword", tag[0]);
        i += tag[0].length;
        inTag = true;
        continue;
      }
      const end = /^[/?]?>/.exec(rest);
      if (end && inTag) {
        push("keyword", end[0]);
        i += end[0].length;
        inTag = false;
        continue;
      }
      const attribute = inTag ? /^[\w:.-]+(?=\s*=)/.exec(rest) : null;
      if (attribute) {
        push("type", attribute[0]);
        i += attribute[0].length;
        continue;
      }
      if (!inTag) {
        const text = /^[^<]+/.exec(rest)?.[0] ?? ch;
        push("plain", text);
        i += text.length;
        continue;
      }
    }
    // Rust: 'a is a lifetime unless a quote closes it (a char).
    const lifetime = lang === "rust" ? /^'[a-z_]\w*(?!')/.exec(rest) : null;
    if (lifetime) {
      push("type", lifetime[0]);
      i += lifetime[0].length;
      continue;
    }
    // An apostrophe inside a plain YAML or INI value ("Kaydet'e bas") opens no string.
    const prose = (lang === "yaml" || lang === "ini") && i > 0 && /[\p{L}\p{N}]/u.test(line.charAt(i - 1));
    if (!prose && (ch === '"' || ch === "'" || ch === "`")) {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j += line[j] === "\\" ? 2 : 1;
      const text = line.slice(i, Math.min(j + 1, line.length));
      // JSON keys read better as names than as strings.
      const isKey = lang === "json" && /^\s*:/.test(line.slice(j + 1));
      push(isKey ? "type" : "string", text);
      i += text.length;
      continue;
    }
    const num = /^-?(?:0x[\da-f]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)[a-z]*/i.exec(rest);
    if (num && (i === 0 || !/[\w$]/.test(line.charAt(i - 1)))) {
      push("number", num[0]);
      i += num[0].length;
      continue;
    }
    const word = /^[A-Za-z_$][\w$]*/.exec(rest);
    if (word) {
      const w = word[0];
      if (literals.has(w)) push("literal", w);
      else if (kw.has(w)) push("keyword", w);
      // Capitalised names (types, classes) in typed languages.
      else if (/^[A-Z][a-z]/.test(w) && !untyped.has(lang)) push("type", w);
      else push("plain", w);
      i += w.length;
      continue;
    }
    push("plain", ch);
    i += 1;
  }
  return { tokens, inBlock };
}

/** What a line has to know of those above it: an open block comment, or the part of an HTTP message it stands in. */
export type LineState = "" | "comment" | "headers" | "body" | "json" | "text";

/**
 * An HTTP message as it is sent: the request or status line, the headers, and
 * after the empty line what it carries, which is JSON more often than not.
 */
function readHttpLine(line: string, state: LineState): { tokens: Token[]; state: LineState } {
  const plain: Token[] = line ? [{ kind: "plain", text: line }] : [];
  // The first line of the body that is not empty tells what the body is.
  const part = state === "body" && line.trim() ? (/^\s*[[{]/.test(line) ? "json" : "text") : state;
  if (part === "json") return { tokens: tokenizeLine(line, "json", false).tokens, state: part };
  if (part === "text") return { tokens: plain, state: part };
  if (part === "body" || !line) return { tokens: plain, state: "body" };
  const first = part === "";
  const parts = first ? /^(\S+)(.*)$/.exec(line) : /^([\w-]+)(:.*)$/.exec(line);
  return {
    tokens: parts
      ? [
          { kind: first ? "keyword" : "type", text: parts[1] ?? "" },
          { kind: "plain", text: parts[2] ?? "" },
        ]
      : plain,
    state: "headers",
  };
}

function readLine(line: string, lang: Language, state: LineState): { tokens: Token[]; state: LineState } {
  if (lang === "http") return readHttpLine(line, state);
  const { tokens, inBlock } = tokenizeLine(line, lang, state === "comment");
  return { tokens, state: inBlock ? "comment" : "" };
}

/** Tokens per line. */
export function highlightLines(code: string, lang: Language): Token[][] {
  let state: LineState = "";
  return code.split("\n").map((line) => {
    const read = readLine(line, lang, state);
    state = read.state;
    return read.tokens;
  });
}

/** The tokens of one line, for a text of which only a part is shown. Its `state` comes from `lineStates`. */
export function highlightLine(line: string, lang: Language, state: LineState = ""): Token[] {
  return readLine(line, lang, state).tokens;
}

/** The states of the lines of a text. */
export type LineStates = { lang: Language; lines: readonly string[]; states: readonly LineState[] };

/**
 * What each line has to know of those above it. With the answer for the text as it was a moment ago, only the lines that
 * changed are read, and those below them that begin differently now. Where no line depends on another (a shell script),
 * there is nothing to read and `states` is empty.
 */
export function lineStates(lines: readonly string[], lang: Language, before?: LineStates): LineStates {
  if (lang !== "http" && !blockComments[lang]) return { lang, lines, states: [] };
  const old = before?.lang === lang ? before : { lines: [], states: [] };
  const shared = Math.min(lines.length, old.lines.length);
  let top = 0;
  while (top < shared && lines[top] === old.lines[top]) top += 1;
  let bottom = 0;
  while (bottom < shared - top && lines.at(-1 - bottom) === old.lines.at(-1 - bottom)) bottom += 1;

  const states = old.states.slice(0, top);
  const last = top - 1;
  let state: LineState = top > 0 ? readLine(lines[last] ?? "", lang, states[last] ?? "").state : "";
  for (let i = top; i < lines.length; i++) {
    const left = lines.length - i;
    // From here on the text is the old one, and so is what it knows of the lines above.
    if (left <= bottom && old.states.at(-left) === state)
      return { lang, lines, states: states.concat(old.states.slice(-left)) };
    states.push(state);
    state = readLine(lines[i] ?? "", lang, state).state;
  }
  return { lang, lines, states };
}

/** Tailwind classes per token kind (token colours from tokens.css). */
export const tokenClass: Record<TokenKind, string> = {
  comment: "text-(--code-comment) italic",
  string: "text-(--code-string)",
  number: "text-(--code-number)",
  keyword: "text-(--code-keyword)",
  literal: "text-(--code-number)",
  type: "text-(--code-type)",
  plain: "",
};
