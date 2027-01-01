import { describe, expect, it } from "vitest";
import { answerLines, answersToSend, PARTS, partCards, togglePick, type Answers, type Question } from "./questions";

const numbers = (answers: Answers) =>
  PARTS.flatMap((_, part) => partCards(part, answers)).flatMap((card) => card.flatMap(({ number }) => number ?? []));
const find = (id: string) => PARTS.flatMap(({ questions }) => questions).find((question) => question.id === id)!;
const extras = find("extras") as Extract<Question, { kind: "several" }>;

describe("partCards", () => {
  it.each<Answers>([{}, { been: "Yes, in the last couple of weeks" }, { been: "Not yet" }, { plan: "Leave" }, { pay: "Yes" }])(
    "counts 1 to 14 without a gap for %o",
    (answers) => expect(numbers(answers)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1))
  );

  it("asks why they're leaving only when they are", () => {
    const ids = (answers: Answers) => partCards(2, answers).flat().map(({ question }) => question.id);
    expect(ids({ plan: "Leave" })).toEqual(expect.arrayContaining(["why", "mind"]));
    expect(ids({ plan: "Keep Premium at $49.99 a month" })).toContain("keep");
    expect(ids({})).not.toContain("why");
  });

  it("gives every question its own id", () => {
    const ids = PARTS.flatMap(({ questions }) => questions.map(({ id }) => id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("answersToSend", () => {
  it("leaves out blanks and answers to questions they're no longer asked", () => {
    const answers = { been: "Yes, but it's been a while", block: ["I haven't had time"], did: "  Hours  ", list: " ", brought: [], ease: 7 };
    expect(answersToSend(answers)).toEqual({ been: "Yes, but it's been a while", did: "Hours", ease: 7 });
  });

  it("keeps the small answers saved beside a question", () => {
    const answers = { been: "Not yet", block: ["Something else"], block_other: "New phone", top2: "Map", testi: "Love it", testi_ok: true };
    expect(answersToSend(answers)).toEqual(answers);
  });

  it("drops permission to share when there's nothing to share", () => {
    expect(answersToSend({ testi: " ", testi_ok: true })).toEqual({});
  });
});

describe("togglePick", () => {
  it("stops at the most allowed, and takes one back", () => {
    const three = extras.options.slice(0, 3);
    expect(togglePick(extras, three, extras.options[3])).toEqual(three);
    expect(togglePick(extras, three, three[0])).toEqual(three.slice(1));
  });

  it("never mixes 'none of these' with the others", () => {
    const none = "None of these, honestly";
    expect(togglePick(extras, [extras.options[0]], none)).toEqual([none]);
    expect(togglePick(extras, [none], extras.options[0])).toEqual([extras.options[0]]);
  });
});

describe("answerLines", () => {
  it("reads each kind of answer back in plain words", () => {
    const answers = { block: ["I haven't had time", "Something else"], block_other: "New phone", ease: 7, price: "30", top1: "Search", top3: "Map" };
    expect(answerLines(find("block"), answers)).toEqual(["I haven't had time", "Something else: New phone"]);
    expect(answerLines(find("ease"), answers)).toEqual(["7 out of 10"]);
    expect(answerLines(find("price"), answers)).toEqual(["$30 a month"]);
    expect(answerLines(find("top"), answers)).toEqual(["Search", "Map"]);
    expect(answerLines(find("list"), answers)).toEqual([]);
  });
});
