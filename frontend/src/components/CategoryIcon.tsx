import {
  Fuel, HeartPulse, Package, Plane, Plug, Shield, ShoppingBasket, Tag, Ticket, TrainFront, Utensils,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Dining: Utensils,
  Grocery: ShoppingBasket,
  Travel: Plane,
  Gas: Fuel,
  Online: Package,
  Entertainment: Ticket,
  Transit: TrainFront,
  Utilities: Plug,
  Healthcare: HeartPulse,
  Insurance: Shield,
};

export default function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICONS[category] ?? Tag;
  return <Icon aria-hidden className={className} />;
}
