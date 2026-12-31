import { Save, Settings } from "lucide-react";

import { IconBadge } from "@/components/shared/IconBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

import { BackupManager } from "../backup/BackupManager";
import { AccountSecurity } from "../auth/AccountSecurity";
import { ReminderSettings } from "../reminders/ReminderSettings";
import { START_PAGE_OPTIONS, THEME_OPTIONS } from "./preferencesOptions";
import { usePreferences } from "./usePreferences";
import { usePreferencesForm } from "./usePreferencesForm";

// Muestra el mensaje de error asociado a un campo, si existe.
function FormFieldError({ id, message }) {
  if (!message) return null;

  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}

// Renderiza el campo para el nombre usado en el saludo.
function UserNameField({ value, error, onChange }) {
  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="preferences-user-name">Nombre para saludarte (opcional)</Label>
      <Input
        id="preferences-user-name"
        placeholder="Ej.: Alex"
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "preferences-user-name-error" : "preferences-user-name-help"}
      />
      <p id="preferences-user-name-help" className="text-xs text-muted-foreground">
        Aparecerá en el saludo de la pantalla Hoy.
      </p>
      <FormFieldError id="preferences-user-name-error" message={error} />
    </div>
  );
}

// Renderiza un selector de preferencias con su texto de ayuda.
function PreferencesSelectField({ id, label, value, error, options, helperText, onChange }) {
  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : `${id}-help`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
      <p id={`${id}-help`} className="text-xs text-muted-foreground">
        {helperText}
      </p>
      <FormFieldError id={`${id}-error`} message={error} />
    </div>
  );
}

// Renderiza la casilla para ocultar los hábitos completados en Hoy.
function HideCompletedField({ isChecked, onChange }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border px-4 py-3">
      <input
        id="preferences-hide-completed"
        type="checkbox"
        className="mt-0.5 size-4 accent-primary"
        checked={isChecked}
        onChange={onChange}
      />
      <div className="space-y-1">
        <Label htmlFor="preferences-hide-completed">Ocultar hábitos completados hoy</Label>
        <p className="text-xs text-muted-foreground">Solo afecta a la lista de Hoy; el progreso diario se sigue calculando.</p>
      </div>
    </div>
  );
}

// Muestra el mensaje de confirmación tras guardar las preferencias.
function FormFeedback({ message }) {
  if (!message) return null;

  return (
    <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
      {message}
    </p>
  );
}

// Renderiza el título de la pantalla de preferencias.
function PreferencesHeader() {
  return (
    <div className="flex items-center gap-3">
      <IconBadge>
        <Settings className="size-5" aria-hidden="true" />
      </IconBadge>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Preferencias</h1>
        <p className="text-muted-foreground">Personaliza la apariencia y el comportamiento de HabitFlow.</p>
      </div>
    </div>
  );
}

// Renderiza el formulario para guardar las preferencias personales.
export function PreferencesPage() {
  const { preference, updatePreferences, isDarkTheme } = usePreferences();
  const { values, errors, successMessage, updateField, handleHideCompletedChange, handleSubmit } =
    usePreferencesForm(preference, updatePreferences);
  const currentThemeLabel = isDarkTheme ? "oscuro" : "claro";

  return (
    <section className="space-y-6">
      <PreferencesHeader />
      <Card>
        <CardHeader>
          <CardTitle>Preferencias personales</CardTitle>
          <CardDescription>Los cambios se aplican al guardar y se conservan en este dispositivo.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <UserNameField value={values.userName} error={errors.userName} onChange={updateField("userName")} />
            <div className="grid gap-4 sm:grid-cols-2">
              <PreferencesSelectField
                id="preferences-theme"
                label="Tema"
                value={values.theme}
                error={errors.theme}
                options={THEME_OPTIONS}
                helperText={`Actualmente se muestra en modo ${currentThemeLabel}.`}
                onChange={updateField("theme")}
              />
              <PreferencesSelectField
                id="preferences-start-page"
                label="Página inicial"
                value={values.startPage}
                error={errors.startPage}
                options={START_PAGE_OPTIONS}
                helperText="Se aplicará al abrir la app o al pulsar el logo."
                onChange={updateField("startPage")}
              />
            </div>
            <HideCompletedField isChecked={values.hideCompletedToday} onChange={handleHideCompletedChange} />
            <FormFeedback message={successMessage} />
            <Button type="submit" className="w-full sm:w-auto">
              <Save />
              Guardar preferencias
            </Button>
          </form>
        </CardContent>
      </Card>
      <ReminderSettings />
      <BackupManager />
      <AccountSecurity />
    </section>
  );
}
