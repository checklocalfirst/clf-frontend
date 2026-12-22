import { apiFetch } from "../api";

/**
 * The team's social media guide. The API keeps the text, because this website's code is
 * public and the guide is for the team only.
 *
 * It's written in markdown, and only the parts the guide uses are understood: `##` and
 * `###` headings, paragraphs, lists, `- [ ]` checklists, tables, ``` blocks to copy,
 * **bold** and links. Anything else shows as plain text, never as HTML.
 */
export type GuideBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "list"; kind: "bullets" | "steps" | "checks"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "example"; text: string };

export interface GuideSection {
  /** For links to the section, e.g. `#shot-lists`. */
  id: string;
  title: string;
  blocks: GuideBlock[];
}

export type InlinePart = { text: string; bold?: boolean; href?: string };

export async function getGuide(token: string): Promise<GuideSection[]> {
  const { markdown } = await apiFetch<{ markdown: string }>("/team/social/guide", { token });
  return parseGuide(markdown);
}

const LIST_ITEMS = [
  { kind: "checks", pattern: /^- \[ \] / },
  { kind: "bullets", pattern: /^- / },
  { kind: "steps", pattern: /^\d+\. / },
] as const;

const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const cells = (row: string) =>
  row
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

/** The guide's `##` sections, in order. Text before the first one is left out. */
export function parseGuide(markdown: string): GuideSection[] {
  const sections: GuideSection[] = [];
  const lines = markdown.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      const title = line.slice(3);
      sections.push({ id: slug(title), title, blocks: [] });
      continue;
    }
    const blocks = sections.at(-1)?.blocks;
    if (!blocks) continue;

    /** The lines from here on that match, leaving `i` on the last of them. */
    const run = (matches: (text: string) => boolean) => {
      const start = i;
      while (i + 1 < lines.length && matches(lines[i + 1])) i++;
      return lines.slice(start, i + 1);
    };

    const list = LIST_ITEMS.find(({ pattern }) => pattern.test(line));
    if (line.startsWith("### ")) {
      blocks.push({ type: "heading", text: line.slice(4) });
    } else if (line.startsWith("```")) {
      const [, ...text] = run((next) => !next.startsWith("```"));
      i++; // the closing ```
      blocks.push({ type: "example", text: text.join("\n") });
    } else if (line.startsWith("|")) {
      const [head, , ...rows] = run((next) => next.startsWith("|")).map(cells);
      blocks.push({ type: "table", head, rows });
    } else if (list) {
      const items = run((next) => list.pattern.test(next)).map((item) => item.replace(list.pattern, ""));
      blocks.push({ type: "list", kind: list.kind, items });
    } else {
      blocks.push({ type: "text", text: line });
    }
  }
  return sections;
}

/** Splits a line into plain, **bold** and [linked](https://…) parts. Only web links become links. */
export function inlineParts(text: string): InlinePart[] {
  return text
    .split(/(\*\*.+?\*\*|\[[^\]]+\]\(https:\/\/[^)\s]+\))/)
    .filter(Boolean)
    .map((part) => {
      const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part);
      if (link) return { text: link[1], href: link[2] };
      if (/^\*\*.+\*\*$/.test(part)) return { text: part.slice(2, -2), bold: true };
      return { text: part };
    });
}
