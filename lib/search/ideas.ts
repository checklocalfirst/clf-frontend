/**
 * The things to search for that move along under the home page's search box (Tessa, Dec
 * 2026), each with the live business that makes it a good search. An idea is left out once
 * its business is gone. Checked against the live search Dec 31 2026: each one finds its
 * business. Check a new one the same way before adding it: the search also matches loosely
 * ("tacos" finds a computer shop, through "macos").
 */
export const SEARCH_IDEAS: readonly { term: string; slug: string }[] = [
  { term: "Oil change", slug: "equality-automotive" },
  { term: "Houseplants", slug: "sierra-water" },
  { term: "Haircuts", slug: "mane-collective--co" },
  { term: "Cookies", slug: "little-lupine-bakery" },
  { term: "Knife sharpening", slug: "honed-by-jones" },
  { term: "Candles", slug: "capone-and-co-scent-company" },
  { term: "Computer repair", slug: "reno-computer-fix" },
  { term: "Vintage furniture", slug: "the-nest" },
  { term: "Yoga classes", slug: "temple-yoga-reno" },
  { term: "Toilet brush", slug: "the-waste-less-shop" },
  { term: "Face painting", slug: "little-inks-" },
  { term: "Cocktails", slug: "centro-bar-and-kitchen" },
  { term: "Plumber", slug: "cbo-plumbing-llc" },
  { term: "Earrings", slug: "black-hole-body-piercing" },
  { term: "Coffee beans", slug: "segara-coffee" },
  { term: "Window cleaning", slug: "bennys-window-cleaning" },
  { term: "Facials", slug: "skin-by-tessa-" },
  { term: "Birthday gifts", slug: "the-shoppe-at-hillcrest" },
  { term: "Chiropractor", slug: "smith-chiropractic" },
  { term: "Loose leaf tea", slug: "modestmix-teas" },
  { term: "Wedding invitations", slug: "the-stylish-scribe" },
  { term: "Baby clothes", slug: "little-outlaw" },
  { term: "Pilates", slug: "studio-li" },
  { term: "Chicken feed", slug: "sierra-water" },
  { term: "House cleaning", slug: "luminous-living-cleaning-services" },
  { term: "Lip balm", slug: "the-radish-hotel" },
  { term: "Family photos", slug: "photography-by-izabella" },
  { term: "Brake repair", slug: "equality-automotive" },
  { term: "Teeth whitening", slug: "luxe-whitening-lounge" },
  { term: "Ceramics", slug: "tahoe-trunk-show" },
  { term: "Float tank", slug: "healing-one" },
  { term: "Bridal makeup", slug: "caliber-hair--makeup-studio" },
  { term: "Interior designer", slug: "bridget-giroux-design" },
  { term: "Bookkeeping", slug: "meliora-consulting" },
  { term: "Flowers", slug: "sierra-water" },
  { term: "Water heater", slug: "cbo-plumbing-llc" },
];

/** The ideas whose business is live, or all of them when the API can't say which are. */
export function liveSearchIdeas(liveSlugs: readonly string[]): string[] {
  const live = new Set(liveSlugs);
  const current = SEARCH_IDEAS.filter((idea) => live.has(idea.slug));
  return (current.length > 0 ? current : SEARCH_IDEAS).map((idea) => idea.term);
}
