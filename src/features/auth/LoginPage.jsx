import { useState } from "react";

import { LogIn } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { IconBadge } from "@/components/shared/IconBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useAuth } from "./useAuth";

// Renderiza un campo de texto del formulario de acceso.
function AuthTextField({ id, label, type, value, autoComplete, onChange }) {
  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} onChange={handleChange} autoComplete={autoComplete} required />
    </div>
  );
}

// Renderiza el acceso con cuenta o el registro de una cuenta nueva.
export function LoginPage() {
  const { user, isLoadingSession, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegisterMode = mode === "register";

  // Envía el acceso o el registro y navega a la página inicial si sale bien.
  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      if (isRegisterMode) {
        await register({ email, password, name });
      } else {
        await login({ email, password });
      }
      navigate("/", { replace: true });
    } catch (error) {
      setErrorMessage(error.message ?? "No se ha podido completar el acceso. Inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Cambia entre acceso y registro limpiando el error anterior.
  function handleModeChange(nextMode) {
    return () => {
      setMode(nextMode);
      setErrorMessage("");
    };
  }

  if (!isLoadingSession && user) return <Navigate to="/" replace />;

  return (
    <section className="mx-auto w-full max-w-md space-y-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <IconBadge>
          <LogIn className="size-5" aria-hidden="true" />
        </IconBadge>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{isRegisterMode ? "Crear cuenta" : "Acceder"}</h1>
          <p className="text-muted-foreground">Sincroniza tus hábitos entre dispositivos con tu cuenta.</p>
        </div>
      </div>
      <Card>
        <CardHeader>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modo de acceso">
            <Button type="button" variant={!isRegisterMode ? "default" : "outline"} onClick={handleModeChange("login")}>
              Iniciar sesión
            </Button>
            <Button type="button" variant={isRegisterMode ? "default" : "outline"} onClick={handleModeChange("register")}>
              Soy nuevo
            </Button>
          </div>
          <CardTitle>{isRegisterMode ? "Regístrate gratis" : "Bienvenido de nuevo"}</CardTitle>
          <CardDescription>
            {isRegisterMode
              ? "Tus hábitos locales se subirán a tu cuenta al registrarte."
              : "Si tu cuenta está vacía, tus datos locales se subirán al acceder."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegisterMode ? (
              <AuthTextField id="auth-name" label="Nombre" type="text" value={name} autoComplete="name" onChange={(event) => setName(event.target.value)} />
            ) : null}
            <AuthTextField id="auth-email" label="Correo electrónico" type="email" value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} />
            <AuthTextField
              id="auth-password"
              label="Contraseña"
              type="password"
              value={password}
              autoComplete={isRegisterMode ? "new-password" : "current-password"}
              onChange={(event) => setPassword(event.target.value)}
            />
            {!isRegisterMode ? (
              <p className="text-right text-sm">
                <Link to="/forgot-password" className="text-primary underline-offset-4 hover:underline">
                  ¿Has olvidado tu contraseña?
                </Link>
              </p>
            ) : null}
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <Button type="submit" disabled={isSubmitting} className="w-full">
              <LogIn />
              {isSubmitting ? "Comprobando…" : isRegisterMode ? "Registrarme" : "Acceder"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Tu sesión se guarda en una cookie segura del navegador. Sin cuenta, la app sigue en modo local.
            </p>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
