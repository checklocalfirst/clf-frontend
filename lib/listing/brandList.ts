/**
 * Reads the brands a shop carries out of a file or a pasted list (Tessa, Dec 2026), so
 * nobody types them one by one. Runs in the browser: only the names are sent to us.
 */
import { KEYWORD_MAX_LENGTH, sameKeyword } from "./keywords";

/** The most names saved at once (the API's limit too). */
export const MAX_BRANDS = 500;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export interface BrandTable {
  /** Column names, or null for a plain list. */
  headers: string[] | null;
  rows: string[][];
  /** The column that looks like the brands. */
  column: number;
}

const BRAND_HEADER = /^(brand|vendor|manufacturer|maker|designer|label|supplier)s?( name)?$/i;
const NAME_HEADER = /^(name|title|products?|items?)( name| title)?$/i;

/** Rows and cells of comma, tab or semicolon separated text, with quoted cells. */
export function parseCells(text: string): string[][] {
  const firstLine = text.split(/\r?\n|\r/, 1)[0];
  const count = (mark: string) => firstLine.split(mark).length;
  const separator = ["\t", ";"].find((mark) => count(mark) > count(",")) ?? ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim().replace(/\s+/g, " "));
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell.trim()) quoted = true;
    else if (c === separator) endCell();
    else if (c === "\n" || c === "\r") endRow();
    else cell += c;
  }
  endRow();
  return rows;
}

/** A shop's product file has a row of column names; anything else is a plain list. */
export function readBrandTable(text: string): BrandTable {
  const rows = parseCells(text.replace(/^\uFEFF/, ""));
  const first = rows[0] ?? [];
  const brand = first.findIndex((h) => BRAND_HEADER.test(h));
  const name = first.findIndex((h) => NAME_HEADER.test(h));
  const sameWidth = first.length > 1 && rows.length > 2 && rows.every((r) => r.length === first.length);
  if (rows.length > 1 && (brand !== -1 || name !== -1 || sameWidth)) {
    return { headers: first.map((h, i) => h || `Column ${i + 1}`), rows: rows.slice(1), column: Math.max(brand !== -1 ? brand : name, 0) };
  }
  return { headers: null, rows: rows.flat().map((cell) => [cell]), column: 0 };
}

/** The different names in one column, without blanks, bare numbers or repeats. */
export function brandNames(table: BrandTable): string[] {
  const seen = new Map<string, string>();
  for (const row of table.rows) {
    const name = row[table.column] ?? "";
    if (/\p{L}/u.test(name) && name.length <= KEYWORD_MAX_LENGTH && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()];
}

/** Adds names to a list, skipping ones already on it. */
export function mergeBrands(current: readonly string[], added: readonly string[]): string[] {
  return [...current, ...added.filter((name) => !current.some((c) => sameKeyword(c, name)))];
}

/** The list so far, and what's in the paste box but not added yet. */
export interface BrandsValue {
  names: readonly string[];
  pasted: string;
}

export const EMPTY_BRANDS: BrandsValue = { names: [], pasted: "" };

/** Everything to save: a list left in the paste box counts, even if "Add this list" wasn't pressed. */
export function allBrands({ names, pasted }: BrandsValue): string[] {
  return mergeBrands(names, brandNames(readBrandTable(pasted))).slice(0, MAX_BRANDS);
}

/** What's wrong with a chosen file, in words that say what to do; null when it can be read. */
export function fileProblem(file: Pick<File, "name" | "size">): string | null {
  if (/\.(xlsx?|numbers|ods)$/i.test(file.name)) {
    return "That's a spreadsheet file, which we can't open here. Copy the column with your brands and paste it in the box below, or save the file as a CSV and choose that.";
  }
  if (!/\.(csv|tsv|txt)$/i.test(file.name)) return "Choose a CSV or text file, or paste your list in the box below.";
  if (file.size > MAX_FILE_BYTES) return "That file is too big. Paste just the brand names in the box below.";
  return null;
}

/** Excel on Windows often saves accents in an older encoding than the rest of the world. */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
