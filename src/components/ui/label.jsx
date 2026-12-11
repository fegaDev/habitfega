import { Label as LabelPrimitive } from "@radix-ui/react-label";

import { cn } from "@/lib/utils";

// Renderiza la etiqueta asociada a un campo de formulario.
function Label({ className, ...props }) {
  return (
    <LabelPrimitive
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
