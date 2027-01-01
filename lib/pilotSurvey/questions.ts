/**
 * The pilot survey's questions, worded by Tessa (2026-12-31). The survey page draws them and the
 * admin page puts the answers back under them. The API stores answers by question id, so never
 * reuse or rename an id once the survey is out.
 */

export type Answer = string | number | boolean | string[];
export type Answers = Record<string, Answer>;

interface Base {
  id: string;
  label: string;
  help?: string;
  /** Asked only when this is true of the answers so far. */
  when?: (answers: Answers) => boolean;
  /** Belongs to the question above: no number, same card. "boxed" puts it in its own soft box. */
  follows?: "plain" | "boxed";
}

export type Question = Base &
  (
    | { kind: "text"; /** A tick box under it, saved as `<id>_ok`. */ permission?: string }
    | { kind: "choice"; options: string[]; twoColumns?: boolean }
    /** `alone`: options that can't go with others. "Something else" gets a line to type in, saved as `<id>_other`. */
    | { kind: "several"; options: string[]; twoColumns?: boolean; most?: number; alone?: string[] }
    | { kind: "rating" }
    | { kind: "price" }
    /** Three short lines, saved as `<id>1` to `<id>3`. */
    | { kind: "three" }
  );

export const SOMETHING_ELSE = "Something else";

const notIn = (a: Answers) => a.been === "Not yet";
const plan = (start: string) => (a: Answers) => String(a.plan ?? "").startsWith(start);

export const PARTS: { title: string; questions: Question[] }[] = [
  {
    title: "Your dashboard",
    questions: [
      {
        id: "been",
        kind: "choice",
        label: "Have you been in your dashboard yet?",
        twoColumns: true,
        options: ["Yes, in the last couple of weeks", "Yes, but it's been a while", "Not yet"],
      },
      {
        id: "block",
        kind: "several",
        label: "No worries at all, this is really helpful to know! What got in the way?",
        help: "Tap any that fit.",
        twoColumns: true,
        when: notIn,
        options: [
          "I didn't know I had one",
          "I couldn't find where to sign in",
          "I had trouble with my password or login",
          "I got in, but didn't know what to do next",
          "I haven't had time",
          "I didn't have a reason to",
          SOMETHING_ELSE,
        ],
      },
      { id: "worthin", kind: "text", label: "What would make it worth signing in?", when: notIn },
      { id: "did", kind: "text", label: "What did you go in there to do? Were you able to do it?", when: (a) => !notIn(a) },
      { id: "conf", kind: "text", label: "What was confusing, annoying, or missing?", when: (a) => !notIn(a) },
    ],
  },
  {
    title: "Your listing and the website",
    questions: [
      {
        id: "list",
        kind: "text",
        label: "Look at your listing like a customer who's never heard of you. What's wrong, missing, or doesn't sound like you?",
      },
      {
        id: "search",
        kind: "text",
        label: "Search the site for three things you sell or do. Which ones didn't bring up your business?",
      },
      {
        id: "shop",
        kind: "text",
        label: "Now look for something you'd actually buy from another local business. What was annoying or hard to find?",
      },
      { id: "ease", kind: "rating", label: "How easy is the website to use overall?" },
      { id: "ten", kind: "text", label: "What would get it closer to a 10?", follows: "plain" },
    ],
  },
  {
    title: "Is it worth it?",
    questions: [
      {
        id: "brought",
        kind: "several",
        label: "Has Check Local First brought you anything yet?",
        help: "Tap any that fit.",
        alone: ["Nothing yet", "I can't tell"],
        options: ["A customer", "A call or message", "New followers", "Nothing yet", "I can't tell"],
      },
      {
        id: "extras",
        kind: "several",
        label: "Which Premium extras matter most to you?",
        help: "Pick up to three.",
        twoColumns: true,
        most: 3,
        alone: ["None of these, honestly"],
        options: [
          "Showing up higher in search and the directory",
          "Being featured on the home page",
          "Instagram stories and a spotlight on our feed",
          'The "Our story" timeline on my listing',
          "Member discounts at other local businesses",
          "Premium member events (coming soon)",
          "None of these, honestly",
        ],
      },
      {
        id: "plan",
        kind: "choice",
        label: "If your free months ended today, what would you do?",
        twoColumns: true,
        options: ["Keep Premium at $49.99 a month", "Go to Basic at $19.99 a month", "Leave", "Not sure"],
      },
      {
        id: "keep",
        kind: "text",
        label: "What makes it worth keeping? What could we add that would make it even better?",
        follows: "boxed",
        when: plan("Keep"),
      },
      {
        id: "basic",
        kind: "text",
        label: "What's the main reason? What would we need to change or add for you to stay on Premium?",
        follows: "boxed",
        when: plan("Go to Basic"),
      },
      {
        id: "why",
        kind: "several",
        label: "I'd really like to know why.",
        help: "Tap any that fit.",
        follows: "boxed",
        when: plan("Leave"),
        options: [
          "It costs too much",
          "It hasn't brought me customers",
          "I don't have time for it",
          "It's hard to use",
          SOMETHING_ELSE,
        ],
      },
      { id: "mind", kind: "text", label: "What could we do to change your mind?", follows: "boxed", when: plan("Leave") },
      {
        id: "unsure",
        kind: "text",
        label: "What would you need to see from us to decide?",
        follows: "boxed",
        when: plan("Not sure"),
      },
      {
        id: "price",
        kind: "price",
        label: "If you got to pick a fair price for Premium, what would it be?",
        help: "For context, I'm not a billionaire with a big team. I own a shop, and this is my second job. I stay up late building it after my kid has gone to bed. So knowing that, what is it honestly worth to you?",
      },
      {
        id: "pay",
        kind: "choice",
        label: "Would you ever pay more than $49.99 a month?",
        help: "Don't worry, saying yes won't raise your price!",
        follows: "plain",
        options: ["Yes", "Maybe", "No"],
      },
      {
        id: "paywhat",
        kind: "text",
        label: "What would it need to do for your business to be worth more?",
        follows: "boxed",
        when: (a) => a.pay === "Yes" || a.pay === "Maybe",
      },
    ],
  },
  {
    title: "Last few",
    questions: [
      { id: "top", kind: "three", label: "What are the top three things you'd change, fix, or add?", help: "Big or tiny." },
      {
        id: "reach",
        kind: "choice",
        label: "What's the best way to reach you?",
        options: ["Email", "Instagram message", "Text", "Phone call"],
      },
      {
        id: "testi",
        kind: "text",
        label: "If you've had a good experience, would you be willing to write a testimonial for us?",
        permission: "Yes, you can share this with my name and business name.",
      },
    ],
  },
];

const asked = (question: Question, answers: Answers) => !question.when || question.when(answers);

export interface NumberedQuestion {
  question: Question;
  /** Null for a question that follows another. */
  number: number | null;
}

/**
 * One part's questions as cards: each numbered question with the ones that follow it. Numbers
 * count only what this person is asked, so they always run 1, 2, 3 whatever they answer.
 */
export function partCards(part: number, answers: Answers): NumberedQuestion[][] {
  const shown = (questions: Question[]) => questions.filter((question) => asked(question, answers));
  let number = PARTS.slice(0, part).flatMap(({ questions }) => shown(questions)).filter((q) => !q.follows).length;
  const cards: NumberedQuestion[][] = [];
  for (const question of shown(PARTS[part].questions)) {
    if (question.follows) cards[cards.length - 1].push({ question, number: null });
    else cards.push([{ question, number: ++number }]);
  }
  return cards;
}

/** The ids a question's answer is saved under. */
function answerIds(question: Question, answers: Answers): string[] {
  const { id } = question;
  if (question.kind === "three") return [1, 2, 3].map((n) => `${id}${n}`);
  if (question.kind === "text" && question.permission) return [id, `${id}_ok`];
  const picked = answers[id];
  if (Array.isArray(picked) && picked.includes(SOMETHING_ELSE)) return [id, `${id}_other`];
  return [id];
}

/** What to send: only questions they were asked, without the blanks. */
export function answersToSend(answers: Answers): Answers {
  const kept: Answers = {};
  for (const question of PARTS.flatMap(({ questions }) => questions)) {
    if (!asked(question, answers)) continue;
    for (const id of answerIds(question, answers)) {
      const value = typeof answers[id] === "string" ? answers[id].trim() : answers[id];
      if (value === undefined || value === "" || value === false || (Array.isArray(value) && value.length === 0)) continue;
      kept[id] = value;
    }
  }
  // Permission to share means nothing without words to share.
  if (!kept.testi) delete kept.testi_ok;
  return kept;
}

/** Picks or un-picks one option of a "several" question. */
export function togglePick(question: Extract<Question, { kind: "several" }>, picked: string[], option: string): string[] {
  const alone = question.alone ?? [];
  if (picked.includes(option)) return picked.filter((other) => other !== option);
  if (alone.includes(option)) return [option];
  const rest = picked.filter((other) => !alone.includes(other));
  return question.most && rest.length >= question.most ? rest : [...rest, option];
}

/** One question's answer as lines to read. Empty when they skipped it. */
export function answerLines(question: Question, answers: Answers): string[] {
  const value = answers[question.id];
  const other = answers[`${question.id}_other`];
  if (question.kind === "three") return answerIds(question, answers).flatMap((id) => (answers[id] ? [String(answers[id])] : []));
  if (value === undefined) return [];
  if (question.kind === "rating") return [`${value} out of 10`];
  if (question.kind === "price") return [/^\d/.test(String(value)) ? `$${value} a month` : String(value)];
  if (Array.isArray(value)) return value.map((pick) => (pick === SOMETHING_ELSE && other ? `${pick}: ${other}` : pick));
  return [String(value)];
}
