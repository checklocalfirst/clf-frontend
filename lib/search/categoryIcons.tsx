import { createElement } from "react";
import {
  Baby,
  BookOpen,
  Briefcase,
  Car,
  ConciergeBell,
  Dumbbell,
  Flower2,
  Gem,
  Gift,
  GraduationCap,
  Hammer,
  Leaf,
  Mountain,
  Palette,
  PawPrint,
  Scissors,
  Shirt,
  Sofa,
  Sparkles,
  Store,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

// Keyed by the real category slugs from GET /categories, not display labels, since
// those are admin-editable. A category not in this map (a newly added one) still
// renders, with DEFAULT_CATEGORY_ICON.
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "fitness-and-movement": Dumbbell,
  "fitness-movement": Dumbbell, // the slug PLAN §4 (migration 041) used for the same category
  "clothing-and-apparel": Shirt,
  "home-decor-and-furniture": Sofa,
  "gifts-and-specialty": Gift,
  "art-and-design": Palette,
  "jewelry-and-accessories": Gem,
  "plants-and-garden": Flower2,
  "sustainable-living": Leaf,
  "beauty-and-wellness": Sparkles,
  "food-and-drink": UtensilsCrossed,
  "services-and-more": ConciergeBell,
  "kids-and-family": Baby,
  "books-games-media": BookOpen,
  pets: PawPrint,
  "outdoor-and-recreation": Mountain,
  "home-and-property": Hammer,
  "auto-and-transportation": Car,
  "professional-services": Briefcase,
  "personal-and-creative": Scissors,
  "education-and-classes": GraduationCap,
};

export const DEFAULT_CATEGORY_ICON: LucideIcon = Tag;

/** The "All businesses" tile. */
export const ALL_BUSINESSES_ICON: LucideIcon = Store;

export function categoryIcon(slug: string): LucideIcon {
  return CATEGORY_ICONS[slug] ?? DEFAULT_CATEGORY_ICON;
}

/** A category's icon; `slug` null is the "All businesses" tile. Decorative: hidden from screen readers. */
export function CategoryIcon({ slug, ...props }: { slug: string | null } & LucideProps) {
  return createElement(slug ? categoryIcon(slug) : ALL_BUSINESSES_ICON, { "aria-hidden": true, ...props });
}
