import { useState } from "react";

import { Bell, BellOff, Save } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/useAuth";
import { useHabits } from "@/features/habits/useHabits";

import { useReminders } from "./useReminders";

const DEFAULT_REMINDER_DRAFT = { enabled: false, time: "09:00" };

// Convierte la lista de recordatorios en borradores editables por hábito.
function buildDrafts(reminders) {
  return Object.fromEntries(
    reminders.map((reminder) => [reminder.habitId, { enabled: reminder.enabled, time: reminder.time }]),
  );
}

// Devuelve el mensaje que explica por qué no se pueden activar las notificaciones.
function getDeviceMessage(deviceState) {
  if (!deviceState.isSupported) return "Este navegador no admite notificaciones push.";
  if (!deviceState.isConfigured) return "Los recordatorios push aún no están configurados en este servidor.";
  if (deviceState.permission === "denied") {
    return "El navegador ha bloqueado las notificaciones. Actívalas en los ajustes del sitio para recibir avisos.";
  }

  return null;
}

// Muestra el aviso de error o de confirmación de las acciones de recordatorios.
function ReminderFeedback({ errorMessage, successMessage }) {
  if (errorMessage) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {errorMessage}
      </p>
    );
  }
  if (!successMessage) return null;

  return (
    <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
      {successMessage}
    </p>
  );
}

// Envuelve el contenido de la tarjeta de recordatorios.
function RemindersCard({ children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="size-4" aria-hidden="true" />
          Recordatorios
        </CardTitle>
        <CardDescription>
          Recibe un aviso diario en este dispositivo a la hora que elijas para cada hábito.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

// Muestra el estado del permiso y el botón para activar o desactivar el dispositivo.
function DeviceReminderStatus({ deviceState, isBusy, onEnable, onDisable }) {
  const message = getDeviceMessage(deviceState);
  if (message) {
    return <p className="rounded-xl border px-4 py-3 text-sm text-muted-foreground">{message}</p>;
  }

  const isSubscribed = deviceState.isSubscribed;

  return (
    <div className="flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">
        {isSubscribed
          ? "Recordatorios activos en este dispositivo."
          : "Activa las notificaciones en este dispositivo para recibir los recordatorios."}
      </p>
      <Button type="button" variant={isSubscribed ? "outline" : "default"} onClick={isSubscribed ? onDisable : onEnable} disabled={isBusy}>
        {isSubscribed ? <BellOff aria-hidden="true" /> : <Bell aria-hidden="true" />}
        {isSubscribed ? "Desactivar en este dispositivo" : "Activar recordatorios en este dispositivo"}
      </Button>
    </div>
  );
}

// Renderiza una fila con el interruptor y la hora de un hábito.
function HabitReminderRow({ habit, draft, disabled, onChange }) {
  const enabledId = `reminder-enabled-${habit.id}`;
  const timeId = `reminder-time-${habit.id}`;

  // Actualiza el interruptor del hábito manteniendo su hora.
  function handleEnabledChange(event) {
    onChange(habit.id, { ...draft, enabled: event.target.checked });
  }

  // Actualiza la hora del recordatorio manteniendo su estado.
  function handleTimeChange(event) {
    onChange(habit.id, { ...draft, time: event.target.value });
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <input
          id={enabledId}
          type="checkbox"
          className="mt-0.5 size-4 accent-primary"
          checked={draft.enabled}
          disabled={disabled}
          onChange={handleEnabledChange}
        />
        <div className="space-y-1">
          <Label htmlFor={enabledId}>Recordar {habit.name}</Label>
          <p className="text-xs text-muted-foreground">Aviso diario mientras el hábito esté activo.</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor={timeId} className="text-xs text-muted-foreground">
          Hora
        </Label>
        <Input
          id={timeId}
          type="time"
          className="w-32"
          value={draft.time}
          disabled={!draft.enabled || disabled}
          aria-label={`Hora para ${habit.name}`}
          onChange={handleTimeChange}
        />
      </div>
    </div>
  );
}

// Gestiona los borradores de recordatorios, sus cambios sin guardar y su envío.
function useReminderDrafts(reminders) {
  const [drafts, setDrafts] = useState(() => buildDrafts(reminders));
  const [dirtyHabitIds, setDirtyHabitIds] = useState([]);
  const [previousReminders, setPreviousReminders] = useState(reminders);

  if (previousReminders !== reminders) {
    setPreviousReminders(reminders);
    setDrafts(buildDrafts(reminders));
    setDirtyHabitIds([]);
  }

  // Actualiza un borrador y lo marca como pendiente de guardar.
  function updateDraft(habitId, nextDraft) {
    setDrafts((current) => ({ ...current, [habitId]: nextDraft }));
    setDirtyHabitIds((current) => (current.includes(habitId) ? current : [...current, habitId]));
  }

  // Devuelve solo los recordatorios modificados desde la última carga.
  function getUpdates() {
    return dirtyHabitIds
      .filter((habitId) => drafts[habitId])
      .map((habitId) => ({ habitId, input: drafts[habitId] }));
  }

  return { drafts, dirtyHabitIds, updateDraft, getUpdates };
}

// Renderiza la lista de hábitos activos con sus recordatorios editables.
function RemindersForm({ habits, drafts, dirtyHabitIds, isBusy, onDraftChange, onSubmit }) {
  if (habits.length === 0) {
    return <p className="text-sm text-muted-foreground">Crea un hábito activo para configurar recordatorios.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-3">
        {habits.map((habit) => (
          <HabitReminderRow
            key={habit.id}
            habit={habit}
            draft={drafts[habit.id] ?? DEFAULT_REMINDER_DRAFT}
            disabled={isBusy}
            onChange={onDraftChange}
          />
        ))}
      </div>
      <Button type="submit" disabled={isBusy || dirtyHabitIds.length === 0}>
        <Save aria-hidden="true" />
        {isBusy ? "Guardando…" : "Guardar recordatorios"}
      </Button>
    </form>
  );
}

// Carga y muestra los recordatorios de una cuenta con sesión iniciada.
function ActiveReminders({ habits }) {
  const { reminders, deviceState, isLoading, isBusy, errorMessage, successMessage, saveReminders, enableDevice, disableDevice } =
    useReminders();
  const { drafts, dirtyHabitIds, updateDraft, getUpdates } = useReminderDrafts(reminders);
  const activeHabits = habits.filter((habit) => !habit.archived);

  // Guarda los recordatorios modificados desde el formulario.
  function handleSubmit(event) {
    event.preventDefault();
    saveReminders(getUpdates());
  }

  return (
    <RemindersCard>
      <DeviceReminderStatus deviceState={deviceState} isBusy={isBusy} onEnable={enableDevice} onDisable={disableDevice} />
      <ReminderFeedback errorMessage={errorMessage} successMessage={successMessage} />
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Cargando recordatorios…</p>
      ) : (
        <RemindersForm
          habits={activeHabits}
          drafts={drafts}
          dirtyHabitIds={dirtyHabitIds}
          isBusy={isBusy}
          onDraftChange={updateDraft}
          onSubmit={handleSubmit}
        />
      )}
    </RemindersCard>
  );
}

// Muestra la tarjeta de recordatorios o un aviso para iniciar sesión.
export function ReminderSettings() {
  const { user } = useAuth();
  const { habits } = useHabits();

  if (!user) {
    return (
      <RemindersCard>
        <p className="text-sm text-muted-foreground">
          Inicia sesión para activar recordatorios push y elegir la hora de cada hábito.
        </p>
        <Button asChild variant="outline" className="w-full sm:w-auto">
          <Link to="/login">Iniciar sesión</Link>
        </Button>
      </RemindersCard>
    );
  }

  return <ActiveReminders habits={habits} />;
}
