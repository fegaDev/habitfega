import { useState } from "react";

import { KeyRound } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { IconBadge } from "@/components/shared/IconBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/services/api/apiClient";

const MIN_PASSWORD_LENGTH = 8;

// Renderiza el formulario para guardar una contraseña nueva con el token del enlace.
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Valida la coincidencia y envía la contraseña nueva junto al token.
  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (password !== confirmation) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }
    setIsSubmitting(true);

    try {
      await apiFetch("/auth/reset-password", { method: "POST", body: { token, password } });
      setMessage("Contraseña actualizada. Ya puedes iniciar sesión con la nueva.");
      setPassword("");
      setConfirmation("");
    } catch (error) {
      setErrorMessage(error.message ?? "No se ha podido restablecer la contraseña.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <IconBadge>
          <KeyRound className="size-5" aria-hidden="true" />
        </IconBadge>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Nueva contraseña</h1>
          <p className="text-muted-foreground">Al guardarla se cerrarán las sesiones abiertas en otros dispositivos.</p>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Elige tu contraseña</CardTitle>
          <CardDescription>Debe tener entre 8 y 128 caracteres.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-password">Contraseña nueva</Label>
              <Input id="reset-password" type="password" value={password} autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reset-confirmation">Repite la contraseña</Label>
              <Input id="reset-confirmation" type="password" value={confirmation} autoComplete="new-password" onChange={(event) => setConfirmation(event.target.value)} required />
            </div>
            {message ? <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{message}</p> : null}
            {errorMessage ? <p role="alert" className="text-sm text-destructive">{errorMessage}</p> : null}
            <Button type="submit" disabled={isSubmitting || !token} className="w-full">
              {isSubmitting ? "Guardando…" : "Guardar contraseña"}
            </Button>
            <p className="text-center text-sm">
              <Link to="/login" className="text-primary underline-offset-4 hover:underline">
                Ir al acceso
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
