/**
 * Made-up posts for looking at the Local Feed before it's real. The photos are approved
 * photos from each business's own listing; the captions are placeholders that only say what
 * the photo shows. The owners did not write them, so every one is labelled as a sample and
 * none may appear on the live site (LOCAL_FEED_ON in posts.ts).
 */
import { INSTAGRAM_URL } from "@/lib/site";
import type { FeedAuthor, FeedPost } from "./types";

const CATEGORY = {
  "art-and-design": "Art & Design",
  "beauty-and-wellness": "Beauty & Wellness",
  "clothing-and-apparel": "Clothing & Apparel",
  "food-and-drink": "Food & Drink",
  "gifts-and-specialty": "Gifts & Specialty",
  "home-decor-and-furniture": "Home Decor & Furniture",
  "jewelry-and-accessories": "Jewelry & Accessories",
  "plants-and-garden": "Plants & Garden",
  "sustainable-living": "Sustainable Living",
} as const;

// Listings on the live site: the test site's database doesn't have most of these.
const listing = (name: string, slug: string, place: string | null, ...categories: (keyof typeof CATEGORY)[]): FeedAuthor => ({
  name,
  href: `https://www.checklocalfirst.com/businesses/${slug}`,
  place,
  categories: categories.map((c) => ({ slug: c, name: CATEGORY[c] })),
});

const CLF: FeedAuthor = { name: "Check Local First", href: INSTAGRAM_URL, place: "Reno", categories: [] };

/** [hours ago, who, caption, [file in public/feed-samples, alt]...] */
type Sample = [number, FeedAuthor, string, ...[string, string][]];

const SAMPLES: Sample[] = [
  [1, listing("Little Lupine Bakery", "little-lupine-bakery", "Sun Valley", "food-and-drink", "gifts-and-specialty"),
    "Cookies, scones and sweet breads, wrapped up and ready to go home with you.",
    ["lupine-table", "Wrapped breads and cookies on wooden boards"], ["lupine-box", "A bakery gift box tied with gold ribbon"]],
  [3, listing("The Nest", "the-nest", "Reno", "clothing-and-apparel", "home-decor-and-furniture", "gifts-and-specialty"),
    "It's coat weather. The vintage rack is full.",
    ["nest-coats", "A rack of vintage coats, one with a leopard print collar"], ["nest-typewriter", "The keys of an old Royal typewriter"]],
  [5, listing("Segara Coffee", "segara-coffee", null, "food-and-drink", "gifts-and-specialty"),
    "Slow morning, good coffee. Specialty beans from family farms in Indonesia.",
    ["segara-pour", "Pour-over coffee dripping into a glass carafe"], ["segara-box", "A gift box with four bags of Segara coffee"]],
  [8, CLF, "Looking for a last-minute gift? Check local first.",
    ["trunk-tahoe", "A layered piece of art in the shape of Lake Tahoe"]],
  [22, listing("Liminal Artifacts", "liminal-artifacts-", "Reno", "jewelry-and-accessories", "art-and-design"),
    "One of a kind, made by hand here in Reno.",
    ["liminal-ring", "A silver ring with a large blue stone"], ["liminal-pendant", "A flower-shaped pendant with an amber-colored stone"]],
  [26, listing("The Waste Less Shop", "the-waste-less-shop", "Rancharrah", "sustainable-living", "beauty-and-wellness"),
    "Bring your own bottles and fill them up at the BulkBar.",
    ["wasteless-taps", "A row of wooden refill taps on a wall"], ["wasteless-bottles", "Refillable brown glass bottles on a table"]],
  [31, listing("Centro Bar and Kitchen", "centro-bar-and-kitchen", "Midtown", "food-and-drink"),
    "Small plates, made for sharing.",
    ["centro-crudo", "Hamachi crudo in an orange broth"], ["centro-drink", "A pink cocktail with a chili rim and lime"]],
  [47, listing("Sierra Water", "sierra-water", "Reno", "plants-and-garden", "home-decor-and-furniture", "gifts-and-specialty"),
    "Something green for the windowsill.",
    ["sierra-plants", "Houseplants in pots by a bright window"], ["sierra-bags", "Canvas and leather bags hanging on a wall"]],
  [54, listing("The Shoppe at Hillcrest", "the-shoppe-at-hillcrest", "Reno", "gifts-and-specialty", "art-and-design", "plants-and-garden"),
    "Hands busy, phones away. A look inside one of our workshops.",
    ["hillcrest-wreath", "Hands weaving dried flowers onto a hoop"], ["hillcrest-paint", "Someone painting pumpkins on a canvas"]],
  [75, listing("ModestMix Teas", "modestmix-teas", "Reno", "food-and-drink", "gifts-and-specialty"),
    "Organic loose-leaf tea with a sense of humor.",
    ["modestmix", "A smiling person holding out a bag of loose-leaf tea"]],
  [98, listing("Black Hole Body Piercing", "black-hole-body-piercing", "Midtown", "jewelry-and-accessories", "beauty-and-wellness"),
    "Tiny details, up close.",
    ["blackhole-green", "Two pieces of body jewelry with green stones"], ["blackhole-gold", "Two gold pieces of body jewelry with gray stones"]],
  [122, listing("The Radish Hotel", "the-radish-hotel", "Reno", "food-and-drink", "beauty-and-wellness", "gifts-and-specialty"),
    "Garlic chili crisp oil. Good on nearly everything.",
    ["radish-chili", "Jars of garlic chili crisp oil"], ["radish-box", "A wooden Radish Hotel gift box with soap inside"]],
  [150, listing("Capone and Co Scent Company", "capone-and-co-scent-company", "Reno", "home-decor-and-furniture", "beauty-and-wellness", "gifts-and-specialty"),
    "Handcrafted soap, stacked and ready.",
    ["capone-soap", "Bars of handmade soap in brown, pink, cream and teal"]],
  [200, listing("Healing One", "healing-one", "Reno", "beauty-and-wellness"),
    "A quiet corner to land in.",
    ["healing-lounge", "A lounge with string lights, floor cushions and a daybed"]],
  [230, listing("The Jade Lotus", "the-jade-lotus-a-thoughtful-shop", "Reno", "gifts-and-specialty", "clothing-and-apparel", "beauty-and-wellness"),
    "Small gifts with a lot of personality.",
    ["jade-pouch", "A red corduroy pouch with a heart and eye patch"], ["jade-soap", "Two stacked bars of cocoa butter soap"]],
  [290, listing("Tahoe Trunk Show", "tahoe-trunk-show", "Tahoe City", "gifts-and-specialty", "art-and-design", "jewelry-and-accessories"),
    "Made by artists from around the lake.",
    ["trunk-pouch", "A zip pouch in marbled pink, teal and gold fabric"]],
];

export function samplePosts(now: number): FeedPost[] {
  return SAMPLES.map(([hoursAgo, author, caption, ...photos], i) => ({
    id: `sample-${i + 1}`,
    author,
    caption,
    photos: photos.map(([file, alt]) => ({ url: `/feed-samples/${file}.webp`, alt })),
    postedAt: new Date(now - hoursAgo * 3_600_000).toISOString(),
    sample: true,
  }));
}
