import React from 'react';

const createIcon = (name) => {
  const IconComponent = (props) => React.createElement('svg', { ...props, 'data-icon': name });
  IconComponent.displayName = name;
  return IconComponent;
};

const proxy = new Proxy({}, {
  get(target, prop) {
    if (typeof prop === 'string') {
      return createIcon(prop);
    }
    return undefined;
  }
});

export const {
  Car,
  Wine,
  Sparkles,
  Coffee,
  ArrowRight,
  ArrowLeft,
  Check,
  BedDouble,
  Users,
  Search,
  SlidersHorizontal,
  Maximize2,
  RotateCcw,
  Eye,
  Calendar,
  CheckCircle,
  Wifi,
  Tv,
  Bath,
  Shield,
  Clock,
  Waves,
  Compass,
  Star,
  Loader2,
  UtensilsCrossed,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Phone,
  Mail,
  Award,
  Briefcase,
  ChevronRight
} = proxy;

export default proxy;
