import { Indicator as ProgressIndicator, Progress as ProgressPrimitive } from "@radix-ui/react-progress";

import { cn } from "@/lib/utils";

// Renderiza una barra de progreso accesible con el porcentaje indicado.
function Progress({ className, value, ...props }) {
  return (
    <ProgressPrimitive
      value={value}
      data-slot="progress"
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-primary/20", className)}
      {...props}
    >
      <ProgressIndicator
        data-slot="progress-indicator"
        className="h-full w-full flex-1 bg-primary transition-all"
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </ProgressPrimitive>
  );
}

export { Progress };
