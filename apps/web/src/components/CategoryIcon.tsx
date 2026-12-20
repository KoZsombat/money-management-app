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
  size = 18,
}: {
  categoryKey: string;
  size?: number;
}) {
  return (
    <span
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-pill bg-bg-subtle text-muted"
      aria-hidden
    >
      <Icon icon={CATEGORY_ICONS[categoryKey] ?? Tag} size={size} />
    </span>
  );
}
