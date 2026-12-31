/**
 * TEST SITE ONLY (branch `staging`): never merge into main. Made-up answers for walking
 * through sign-up without typing. Fills only what's empty, the way a person would: typing
 * into the boxes on screen and pressing the buttons.
 */
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function answers(): Record<string, string> {
  const n = String(Date.now());
  return {
    "First name": "June",
    "Last name": "Alder",
    Email: `test${n}@example.com`,
    "Mobile phone": `775 555 ${n.slice(-4)}`,
    "Create a password": "practice pass 1",
    "Business name": `Juniper Lane Mercantile ${n.slice(-4)}`,
    "Street address": "50 S Virginia St",
    City: "Reno",
    State: "NV",
    ZIP: "89501",
    "Market name": "Midtown Makers Market",
    Address: "Midtown, Reno",
    "When are you there?": "First Saturdays, 10 to 2",
    Open: "10:00",
    Close: "18:00",
    Website: "juniperlane.example.com",
    Instagram: "@juniperlanereno",
    Facebook: "juniperlanereno",
    "What do you sell or offer?": "Vintage furniture, home decor and handmade gifts from local makers.",
    "Who comes to you?": "People furnishing a first place, and anyone hunting for a gift with a story.",
    "What makes you different?": "I refinish every piece myself in the back of the shop.",
    "Anything else you want people to know about your business? (optional)": "We're dog friendly, and there's parking out back.",
    "Why did you start your business?": "I started refinishing dressers in my garage and ran out of room.",
    "What's your favorite part of what you do?": "Seeing a piece in its new home.",
    "What do you do when you're not working?": "Hiking with my dog and hunting for estate sales.",
    "Anything else you want people to know about you? (optional)": "I grew up in Reno, and my kids help out on Saturdays.",
    "What would you like to offer? (optional)": "Free candle with a purchase over $25",
  };
}

/** Buttons to press when nothing in their group is picked yet. */
const PICKS: readonly (readonly string[])[] = [
  ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  ["Riverside Farmers Market"],
  ["Home Decor & Furniture", "Gifts & Specialty"],
];

const PHOTOS: Record<string, string[]> = {
  main: ["main"],
  feature: ["outside"],
  portrait: ["owner"],
  gallery: ["gallery-1", "gallery-2", "gallery-3", "gallery-4", "gallery-5"],
};

const words = (el: Element) => (el.textContent ?? "").replace(/[✓*]/g, "").trim();

function typeInto(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  // React only notices a change made through the browser's own setter.
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** An example photo as a file, big enough to pass the size check. */
async function photoFile(name: string): Promise<File> {
  const image = new Image();
  image.src = `/listing-examples/${name}.jpg`;
  await image.decode();
  const scale = Math.max(1, 1500 / Math.min(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return new File([blob!], `${name}.jpg`, { type: "image/jpeg" });
}

async function addPhotos() {
  // The listing on the photos step is drawn inside a frame (ListingFrame).
  const pages = [document, ...[...document.querySelectorAll("iframe")].flatMap((frame) => frame.contentDocument ?? [])];
  for (const [spot, names] of Object.entries(PHOTOS)) {
    const place = pages.map((page) => page.querySelector(`[data-spot="${spot}"]`)).find(Boolean);
    const input = place?.querySelector<HTMLInputElement>('input[type="file"]');
    const filled = spot === "gallery" ? (place?.textContent ?? "").split("Example").length - 1 < names.length : place?.hasAttribute("data-filled");
    if (!input || input.disabled || filled) continue;
    const files = new DataTransfer();
    for (const name of names) files.items.add(await photoFile(name));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

/** Fills the page on screen. More than one pass, because some answers open new questions. */
export async function fillExampleAnswers(): Promise<void> {
  const texts = answers();
  for (let pass = 0; pass < 3; pass++) {
    for (const label of document.querySelectorAll<HTMLLabelElement>("main label[for]")) {
      const text = Object.hasOwn(texts, words(label)) ? texts[words(label)] : null;
      const el = document.getElementById(label.htmlFor);
      if (text && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && !el.value) typeInto(el, text);
    }
    const buttons = [...document.querySelectorAll<HTMLButtonElement>("main button[aria-pressed]")];
    for (const names of PICKS) {
      const first = buttons.find((b) => words(b) === names[0]);
      const group = first ? buttons.filter((b) => b.parentElement === first.parentElement) : [];
      if (group.some((b) => b.getAttribute("aria-pressed") === "true")) continue;
      for (const name of names) {
        [...document.querySelectorAll<HTMLButtonElement>("main button[aria-pressed]")].find((b) => words(b) === name)?.click();
        await wait(30);
      }
    }
    await wait(120);
  }
  await addPhotos();
}
