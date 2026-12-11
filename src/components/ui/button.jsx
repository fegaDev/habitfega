import { Slot } from "@radix-ui/react-slot";

import { cn } from "@/lib/utils";

import { buttonVariants } from "./button-variants";

// Renderiza un botón de shadcn/ui o delega el estilo a su hijo si `asChild` es verdadero.
function Button({ className, variant = "default", size = "default", asChild = false, ...props }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button };
