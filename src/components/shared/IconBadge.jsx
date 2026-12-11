import { cn } from "@/lib/utils";

// Renderiza un icono dentro de una insignia con fondo de acento.
export function IconBadge({ children, className }) {
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
