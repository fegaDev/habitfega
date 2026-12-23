import { useState } from "react";

import { ShieldCheck, Trash2, UserX } from "lucide-react";
import { Link } from "react-router-dom";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useChangePasswordForm, useDeleteAccountForm } from "./useAccountForms";
import { useAuth } from "./useAuth";

// Renderiza un campo de contraseña con etiqueta para formularios de seguridad.
function PasswordField({ id, label, value, autoComplete, onChange }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="password" value={value} autoComplete={autoComplete} onChange={onChange} required />
    </div>
  );
}

// Muestra el mensaje de error o confirmación de una acción de cuenta.
function AccountFeedback({ errorMessage, successMessage }) {
  if (errorMessage) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {errorMessage}
      </p>
    );
  }
  if (!successMessage) return null;

  return (
    <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
      {successMessage}
    </p>
  );
}

// Formulario para cambiar la contraseña pidiendo la actual y confirmando la nueva.
function ChangePasswordForm() {
  const { fields, feedback, isSubmitting, updateField, handleSubmit } = useChangePasswordForm();

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PasswordField id="security-current-password" label="Contraseña actual" value={fields.currentPassword} autoComplete="current-password" onChange={updateField("currentPassword")} />
      <PasswordField id="security-new-password" label="Contraseña nueva" value={fields.newPassword} autoComplete="new-password" onChange={updateField("newPassword")} />
      <PasswordField id="security-confirm-password" label="Repite la contraseña nueva" value={fields.confirmation} autoComplete="new-password" onChange={updateField("confirmation")} />
      <AccountFeedback errorMessage={feedback.error} successMessage={feedback.success} />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Guardando…" : "Cambiar contraseña"}
      </Button>
    </form>
  );
}

// Botón con confirmación que revoca todas las sesiones abiertas de la cuenta.
function LogoutAllButton() {
  const { logoutAll } = useAuth();
  const [errorMessage, setErrorMessage] = useState("");

  // Cierra todas las sesiones del servidor y limpia la sesión local.
  async function handleConfirm() {
    setErrorMessage("");
    try {
      await logoutAll();
    } catch (error) {
      setErrorMessage(error.message ?? "No se han podido cerrar las sesiones.");
    }
  }

  return (
    <div className="space-y-2">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="outline">
            <UserX />
            Cerrar sesión en todos los dispositivos
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cerrar todas las sesiones?</AlertDialogTitle>
            <AlertDialogDescription>
              Tendrás que volver a iniciar sesión en este y en cualquier otro dispositivo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>Cerrar todas</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

// Tarjeta con el cambio de contraseña y la revocación de sesiones.
function SecurityCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="size-5" aria-hidden="true" />
          Seguridad
        </CardTitle>
        <CardDescription>Cambia tu contraseña o cierra las sesiones abiertas en otros dispositivos.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ChangePasswordForm />
        <LogoutAllButton />
      </CardContent>
    </Card>
  );
}

// Zona de peligro que pide contraseña y confirmación escrita para borrar la cuenta.
function DangerZone() {
  const form = useDeleteAccountForm();

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <Trash2 className="size-5" aria-hidden="true" />
          Zona de peligro
        </CardTitle>
        <CardDescription>Elimina tu cuenta y todos tus hábitos, registros y preferencias guardados en la nube.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <PasswordField id="delete-account-password" label="Contraseña actual" value={form.password} autoComplete="current-password" onChange={(event) => form.setPassword(event.target.value)} />
        <div className="space-y-2">
          <Label htmlFor="delete-account-confirmation">Escribe ELIMINAR para confirmar</Label>
          <Input id="delete-account-confirmation" value={form.confirmation} onChange={(event) => form.setConfirmation(event.target.value)} />
        </div>
        {form.errorMessage ? (
          <p role="alert" className="text-sm text-destructive">
            {form.errorMessage}
          </p>
        ) : null}
        <DeleteAccountDialog form={form} />
      </CardContent>
    </Card>
  );
}

// Muestra el botón y el diálogo de confirmación final para eliminar la cuenta.
function DeleteAccountDialog({ form }) {
  return (
    <AlertDialog open={form.isOpen} onOpenChange={form.setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" disabled={!form.canDelete}>
          Eliminar mi cuenta
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar tu cuenta definitivamente?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Los hábitos locales de este dispositivo no se borrarán.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={form.isSubmitting} onClick={form.handleDelete} className="bg-destructive text-white hover:bg-destructive/90">
            {form.isSubmitting ? "Eliminando…" : "Eliminar cuenta"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Muestra las opciones de seguridad cuando hay sesión iniciada.
export function AccountSecurity() {
  const { user, isLoadingSession } = useAuth();

  if (isLoadingSession) return null;

  if (!user) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cuenta y seguridad</CardTitle>
          <CardDescription>
            <Link to="/login" className="text-primary underline-offset-4 hover:underline">
              Inicia sesión
            </Link>{" "}
            para cambiar tu contraseña, cerrar sesiones o eliminar tu cuenta.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <SecurityCard />
      <DangerZone />
    </>
  );
}
