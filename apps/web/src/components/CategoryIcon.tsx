import {
  Banknote,
  Bus,
  Coins,
  Ellipsis,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Plane,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { Icon } from './Icon';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  food: UtensilsCrossed,
  transport: Bus,
  housing: House,
  health: HeartPulse,
  study: GraduationCap,
  fun: Plane,
  other: Ellipsis,
  salary: Banknote,
  gift: Gift,
  refund: Coins,
};

export function CategoryIcon({
  categoryKey,
  size = 20,
}: {
  categoryKey: string;
  size?: number;
}) {
  return <Icon icon={CATEGORY_ICONS[categoryKey] ?? Tag} size={size} />;
}
