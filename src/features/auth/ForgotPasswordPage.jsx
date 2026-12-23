import { useState } from "react";

import { MailCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { IconBadge } from "@/components/shared/IconBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/services/api/apiClient";

const GENERIC_MESSAGE = "Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.";

// Renderiza el formulario para solicitar el enlace de restablecimiento de contraseña.
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Envía la solicitud al servidor y muestra siempre una respuesta genérica.
  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await apiFetch("/auth/forgot-password", { method: "POST", body: { email } });
      setMessage(GENERIC_MESSAGE);
    } catch (error) {
      setErrorMessage(error.message ?? "No se ha podido enviar la solicitud.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <IconBadge>
          <MailCheck className="size-5" aria-hidden="true" />
        </IconBadge>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Recuperar contraseña</h1>
          <p className="text-muted-foreground">Te enviaremos un enlace para elegir una contraseña nueva.</p>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Correo de la cuenta</CardTitle>
          <CardDescription>El enlace caduca en una hora y solo puede usarse una vez.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="forgot-email">Correo electrónico</Label>
              <Input id="forgot-email" type="email" value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} required />
            </div>
            {message ? <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{message}</p> : null}
            {errorMessage ? <p role="alert" className="text-sm text-destructive">{errorMessage}</p> : null}
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? "Enviando…" : "Enviar enlace"}
            </Button>
            <p className="text-center text-sm">
              <Link to="/login" className="text-primary underline-offset-4 hover:underline">
                Volver al acceso
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
