"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import PremiumMark from "@/components/admin/PremiumMark";
import { listAdminBusinesses } from "@/lib/admin/businesses";
import { findResults, insidePages, PAGE_WORDS, type FindPage } from "@/lib/admin/find";
import { listAdminUsers } from "@/lib/admin/users";
import { getListingsBoard } from "@/lib/team/listingsBoard";
import { useApiResource } from "@/lib/useApiResource";

const PAUSE_MS = 250;

/**
 * The find box at the top of every admin page (Tessa, 2026-12-30): type part of a business,
 * person or page name and go straight there. Team accounts find businesses and their own
 * pages; people are admin-only, in the API too.
 */
export default function FindBox({ isAdmin, menu }: { isAdmin: boolean; menu: readonly FindPage[] }) {
  const router = useRouter();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // Nothing loads until someone uses the box.
  const [used, setUsed] = useState(false);
  // What the API was last asked for: the text, once typing pauses.
  const [asked, setAsked] = useState("");
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pause.current), []);

  const board = useApiResource(async (token) => (used ? getListingsBoard(token) : []), [used]);
  const admin = useApiResource(
    async (token) => {
      if (!isAdmin || !asked) return null;
      const [businesses, people] = await Promise.all([
        listAdminBusinesses(token, { q: asked, limit: 10, sort: "name" }),
        listAdminUsers(token, { q: asked, limit: 10 }),
      ]);
      return { businesses: businesses.data, people: people.data };
    },
    [isAdmin, asked]
  );

  const query = text.trim();
  const results = findResults(query, {
    isAdmin,
    pages: [...menu.map(({ label, href }) => ({ label, href, words: PAGE_WORDS[href] })), ...insidePages(isAdmin)],
    listings: board.data ?? [],
    businesses: admin.data?.businesses ?? [],
    people: admin.data?.people ?? [],
  });
  const looking = board.loading || (isAdmin && (admin.loading || asked !== query));
  const failed = board.error ?? admin.error;
  const showing = open && query !== "";
  const current = Math.min(active, results.length - 1);
  const optionId = (index: number) => `${id}-option-${index}`;

  function type(value: string) {
    setText(value);
    setOpen(true);
    setActive(0);
    clearTimeout(pause.current);
    pause.current = setTimeout(() => setAsked(value.trim()), PAUSE_MS);
  }

  function clear() {
    clearTimeout(pause.current);
    setText("");
    setAsked("");
    setOpen(false);
  }

  function move(to: number) {
    setActive(to);
    list.current?.querySelector(`#${CSS.escape(optionId(to))}`)?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      if (showing) setOpen(false);
      else clear();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!showing) setOpen(true);
      else if (results.length) move((current + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
    } else if (event.key === "Enter" && showing && results[current]) {
      event.preventDefault();
      router.push(results[current].href);
      clear();
    }
  }

  return (
    <div
      role="search"
      className="relative max-w-[720px]"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Search aria-hidden size={20} strokeWidth={1.8} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#6b7d67]" />
      <input
        type="text"
        role="combobox"
        aria-label={isAdmin ? "Find a business, person or page" : "Find a business or page"}
        aria-expanded={showing}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showing && results.length ? optionId(current) : undefined}
        autoComplete="off"
        spellCheck={false}
        maxLength={100}
        placeholder={isAdmin ? "Find a business, person or page" : "Find a business or page"}
        value={text}
        onFocus={() => {
          setUsed(true);
          setOpen(true);
        }}
        onChange={(event) => type(event.target.value)}
        onKeyDown={onKeyDown}
        className="w-full rounded-full border border-[#dbe0d9] bg-white py-3 pl-12 pr-5 font-body text-[15px] text-[#253022] placeholder:text-[#6b7565] focus:border-[#2c4a34] focus:outline-2 focus:outline-[#2c4a34]"
      />
      {showing && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-[70vh] overflow-y-auto rounded-[16px] border border-[#dbe0d9] bg-white py-2 shadow-lg">
          <div ref={list} id={`${id}-list`} role="listbox" aria-label="Found">
            {results.map((result, index) => (
              <div key={result.key} role="presentation">
                {result.group !== results[index - 1]?.group && (
                  <p role="presentation" className="px-5 pb-1 pt-3 font-body font-semibold text-[12px] text-[#7a6a4d]">
                    {result.group}
                  </p>
                )}
                <Link
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === current}
                  tabIndex={-1}
                  href={result.href}
                  prefetch={false}
                  onClick={clear}
                  onMouseMove={() => setActive(index)}
                  className={`flex flex-wrap items-center gap-x-3 px-5 py-2 font-body text-[15px] text-[#253022] ${index === current ? "bg-[#e4ebe1]" : ""}`}
                >
                  <span className="font-medium">
                    {result.label}
                    <PremiumMark id={result.businessId} />
                  </span>
                  {result.detail && <span className="min-w-0 break-words text-[13px] text-[#596155]">{result.detail}</span>}
                </Link>
              </div>
            ))}
          </div>
          <p role="status" className={`px-5 font-body text-[14px] text-[#596155] ${failed || results.length === 0 ? "py-2" : "sr-only"}`}>
            {failed
              ? "Some of the search didn't load. Check your connection and type it again."
              : results.length > 0
                ? `${results.length} found`
                : looking
                  ? "Looking…"
                  : `Nothing found for “${query}”. Try fewer letters.`}
          </p>
        </div>
      )}
    </div>
  );
}
