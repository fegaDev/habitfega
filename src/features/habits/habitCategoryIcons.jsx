import {
  Bike,
  BookOpen,
  Briefcase,
  Coffee,
  Dumbbell,
  Gamepad2,
  Heart,
  HeartPulse,
  Home,
  Music,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Target,
  Wallet,
} from "lucide-react";

// Renderiza el icono elegido para una categoría personalizada.
export function CustomCategoryIcon({ icon, className }) {
  switch (icon) {
    case "briefcase":
      return <Briefcase className={className} aria-hidden="true" />;
    case "music":
      return <Music className={className} aria-hidden="true" />;
    case "coffee":
      return <Coffee className={className} aria-hidden="true" />;
    case "bike":
      return <Bike className={className} aria-hidden="true" />;
    case "book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "heart":
      return <Heart className={className} aria-hidden="true" />;
    case "target":
      return <Target className={className} aria-hidden="true" />;
    case "shopping-bag":
      return <ShoppingBag className={className} aria-hidden="true" />;
    case "gamepad":
      return <Gamepad2 className={className} aria-hidden="true" />;
    default:
      return <Star className={className} aria-hidden="true" />;
  }
}

// Renderiza el icono de una categoría incorporada o personalizada.
export function HabitCategoryIcon({ category, customCategories = [], className }) {
  const customCategory = customCategories.find((item) => item.id === category);

  if (customCategory) return <CustomCategoryIcon icon={customCategory.icon} className={className} />;

  switch (category) {
    case "health":
      return <HeartPulse className={className} aria-hidden="true" />;
    case "exercise":
      return <Dumbbell className={className} aria-hidden="true" />;
    case "study":
      return <BookOpen className={className} aria-hidden="true" />;
    case "home":
      return <Home className={className} aria-hidden="true" />;
    case "finances":
      return <Wallet className={className} aria-hidden="true" />;
    case "wellbeing":
      return <Sparkles className={className} aria-hidden="true" />;
    default:
      return <Tag className={className} aria-hidden="true" />;
  }
}
