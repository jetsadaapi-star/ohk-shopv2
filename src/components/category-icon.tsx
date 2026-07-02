import {
  UtensilsCrossed,
  CupSoda,
  Shirt,
  Home,
  Leaf,
  Gem,
  Sparkles,
  Wheat,
  Package,
  type LucideIcon,
} from "lucide-react";

// แมปชื่อ icon (เก็บใน Category.iconName) -> คอมโพเนนต์ lucide
const ICONS: Record<string, LucideIcon> = {
  UtensilsCrossed,
  CupSoda,
  Shirt,
  Home,
  Leaf,
  Gem,
  Sparkles,
  Wheat,
};

export function CategoryIcon({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon className={className} />;
}
