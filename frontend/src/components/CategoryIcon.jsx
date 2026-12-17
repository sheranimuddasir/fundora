import {
  BookMarked,
  BookOpen,
  Camera,
  Clapperboard,
  Cpu,
  Drama,
  Gamepad2,
  Hammer,
  Music,
  Newspaper,
  Palette,
  PenTool,
  PersonStanding,
  Shirt,
  UtensilsCrossed
} from "lucide-react";

const ICONS = {
  Art: Palette,
  Comics: BookOpen,
  Crafts: Hammer,
  Dance: PersonStanding,
  Design: PenTool,
  Fashion: Shirt,
  Film: Clapperboard,
  Food: UtensilsCrossed,
  Games: Gamepad2,
  Journalism: Newspaper,
  Music,
  Photography: Camera,
  Publishing: BookMarked,
  Technology: Cpu,
  Theater: Drama
};

export function CategoryIcon({ category, size = 20, strokeWidth = 1.8, className = "" }) {
  const Icon = ICONS[category] || Palette;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}

export { ICONS as CATEGORY_ICONS };
