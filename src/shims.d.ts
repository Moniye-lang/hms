// Ambient type declarations for environment modules
declare module 'next' {
  export type Metadata = any;
}

declare module 'next/link' {
  import React from 'react';
  const Link: React.FC<any>;
  export default Link;
}

declare module 'next/navigation' {
  export function useRouter(): {
    push: (url: string) => void;
    replace: (url: string) => void;
    back: () => void;
    forward: () => void;
    refresh: () => void;
    prefetch: (url: string) => void;
  };
  export function usePathname(): string;
  export function useSearchParams(): URLSearchParams;
  export function useParams<T = Record<string, string | string[]>>(): T;
}

declare module 'lucide-react' {
  import React from 'react';
  export const Loader2: React.FC<any>;
  export const X: React.FC<any>;
  export const ChevronDown: React.FC<any>;
  export const ChevronUp: React.FC<any>;
  export const ChevronLeft: React.FC<any>;
  export const ChevronRight: React.FC<any>;
  export const UserCheck: React.FC<any>;
  export const Check: React.FC<any>;
  export const Bell: React.FC<any>;
  export const BellOff: React.FC<any>;
  export const Share: React.FC<any>;
  export const Smartphone: React.FC<any>;
  export const CheckCheck: React.FC<any>;
  export const Info: React.FC<any>;
  export const CheckCircle: React.FC<any>;
  export const CheckCircle2: React.FC<any>;
  export const Clock: React.FC<any>;
  export const RotateCcw: React.FC<any>;
  export const Building2: React.FC<any>;
  export const Compass: React.FC<any>;
  export const ShieldAlert: React.FC<any>;
  export const BedDouble: React.FC<any>;
  export const UtensilsCrossed: React.FC<any>;
  export const Wine: React.FC<any>;
  export const CalendarCheck: React.FC<any>;
  export const Package: React.FC<any>;
  export const ArrowRight: React.FC<any>;
  export const ArrowLeft: React.FC<any>;
  export const ArrowUp: React.FC<any>;
  export const ArrowDown: React.FC<any>;
  export const ShieldCheck: React.FC<any>;
  export const Sparkles: React.FC<any>;
  export const Calendar: React.FC<any>;
  export const CalendarClock: React.FC<any>;
  export const Users: React.FC<any>;
  export const UserX: React.FC<any>;
  export const Search: React.FC<any>;
  export const MapPin: React.FC<any>;
  export const Phone: React.FC<any>;
  export const Mail: React.FC<any>;
  export const Award: React.FC<any>;
  export const Car: React.FC<any>;
  export const Waves: React.FC<any>;
  export const Briefcase: React.FC<any>;
  export const Wifi: React.FC<any>;
  export const Star: React.FC<any>;
  export const CreditCard: React.FC<any>;
  export const Shield: React.FC<any>;
  export const Filter: React.FC<any>;
  export const SlidersHorizontal: React.FC<any>;
  export const Eye: React.FC<any>;
  export const Coffee: React.FC<any>;
  export const Lock: React.FC<any>;
  export const Printer: React.FC<any>;
  export const Download: React.FC<any>;
  export const ExternalLink: React.FC<any>;
  export const AlertCircle: React.FC<any>;
  export const AlertTriangle: React.FC<any>;
  export const Utensils: React.FC<any>;
  export const Maximize2: React.FC<any>;
  export const Minus: React.FC<any>;
  export const Plus: React.FC<any>;
  export const Bed: React.FC<any>;
  export const Tv: React.FC<any>;
  export const Bath: React.FC<any>;
  export const Heart: React.FC<any>;
  export const ShoppingBag: React.FC<any>;
  export const ChefHat: React.FC<any>;
  export const BellRing: React.FC<any>;
  export const Percent: React.FC<any>;
  export const Tag: React.FC<any>;
  export const Trash2: React.FC<any>;
  export const Receipt: React.FC<any>;
  export const FileText: React.FC<any>;
  export const GlassWater: React.FC<any>;
  export const Banknote: React.FC<any>;
  export const LogIn: React.FC<any>;
  export const LogOut: React.FC<any>;
  export const TrendingUp: React.FC<any>;
  export const Edit: React.FC<any>;
  export const DollarSign: React.FC<any>;
  export const RefreshCw: React.FC<any>;
  export const MoreHorizontal: React.FC<any>;
  export const KeyRound: React.FC<any>;
  export const MoreVertical: React.FC<any>;
  export const Layers: React.FC<any>;
  export const History: React.FC<any>;
  export const PackagePlus: React.FC<any>;
  export const Building: React.FC<any>;
  export const Hash: React.FC<any>;
  export const AlertOctagon: React.FC<any>;
  export const Sliders: React.FC<any>;
  export const Flame: React.FC<any>;
  export const Truck: React.FC<any>;
  export const Copy: React.FC<any>;
  export const Send: React.FC<any>;
  export const MessageSquare: React.FC<any>;
  export const Globe: React.FC<any>;
  export const Boxes: React.FC<any>;
  export const ArrowUpRight: React.FC<any>;
  export const ArrowDownRight: React.FC<any>;
  export const TrendingDown: React.FC<any>;
  export const Edit2: React.FC<any>;
  export const ToggleLeft: React.FC<any>;
  export const ToggleRight: React.FC<any>;
  export const PackageCheck: React.FC<any>;
  const icons: Record<string, React.FC<any>>;
  export default icons;
}

declare module 'vitest' {
  export const describe: (name: string, fn: () => void) => void;
  export const it: (name: string, fn: () => void) => void;
  export const test: (name: string, fn: () => void) => void;
  export const expect: any;
  export const beforeEach: (fn: () => void) => void;
  export const afterEach: (fn: () => void) => void;
  export const vi: any;
}

declare module 'tailwindcss' {
  export type Config = any;
}

declare module 'vitest/config' {
  export const defineConfig: any;
}

declare module 'vite-tsconfig-paths' {
  const tsconfigPaths: any;
  export default tsconfigPaths;
}
