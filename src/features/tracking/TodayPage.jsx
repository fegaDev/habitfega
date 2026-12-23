import { CalendarCheck, CalendarX, PartyPopper, Plus, Sprout } from "lucide-react";
import { Link } from "react-router-dom";

import { IconBadge } from "@/components/shared/IconBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";
import { formatLongDate, getTodayKey } from "@/shared/utils/date";

import { DailyProgress } from "./DailyProgress";
import { HabitEntryCard } from "./HabitEntryCard";
import {
  calculateDailyProgress,
  getEntryValue,
  isHabitCompleted,
  isHabitScheduledOn,
  isPeriodHabit,
} from "./trackingUtils";

// Renderiza el estado vacío cuando todavía no existe ningún hábito activo.
function EmptyTodayState() {
  return (
    <Card>
      <CardHeader>
        <IconBadge>
          <Sprout className="size-5" aria-hidden="true" />
        </IconBadge>
        <CardTitle>Aún no tienes hábitos</CardTitle>
        <CardDescription>Crea tu primer hábito diario para empezar a registrar tu progreso.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link to="/habits">
            <Plus />
            Crear mi primer hábito
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

// Renderiza el mensaje cuando hay hábitos activos pero ninguno programado hoy.
function NoScheduledTodayState() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CalendarX className="size-5 text-muted-foreground" aria-hidden="true" />
          <CardTitle>Hoy no tienes hábitos programados</CardTitle>
        </div>
        <CardDescription>
          Tus hábitos personalizados aparecerán aquí en sus días programados. Las metas semanales y mensuales están más abajo.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

// Renderiza el mensaje cuando todos los hábitos de hoy están ocultos por completados.
function AllCompletedHiddenState() {
  return (
    <Card>
      <CardHeader>
        <IconBadge>
          <PartyPopper className="size-5" aria-hidden="true" />
        </IconBadge>
        <CardTitle>Todos los hábitos de hoy están completados</CardTitle>
        <CardDescription>Has activado ocultar los hábitos completados en Preferencias.</CardDescription>
      </CardHeader>
    </Card>
  );
}

// Renderiza el título y la fecha de la pantalla de hoy.
function TodayHeader({ todayKey, userName }) {
  const description = userName
    ? `Hola, ${userName}. Registra tu avance diario y completa tus objetivos.`
    : "Registra tu avance diario y completa tus objetivos.";

  return (
    <div className="flex items-center gap-3">
      <IconBadge>
        <CalendarCheck className="size-5" aria-hidden="true" />
      </IconBadge>
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{formatLongDate(todayKey)}</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hábitos de hoy</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

// Renderiza las tarjetas de registro de los hábitos programados para hoy.
function TodayHabitList({ habits, customCategories, entries, todayKey, onEntryValueChange }) {
  return (
    <ul className="space-y-4" aria-label="Hábitos programados para hoy">
      {habits.map((habit) => (
        <li key={habit.id}>
          <HabitEntryCard
            habit={habit}
            customCategories={customCategories}
            value={getEntryValue(entries, habit.id, todayKey)}
            entries={entries}
            todayKey={todayKey}
            onValueChange={(value) => onEntryValueChange(habit.id, value)}
          />
        </li>
      ))}
    </ul>
  );
}

// Renderiza las metas semanales y mensuales con su avance y registro de hoy.
function PeriodHabitsSection({ habits, customCategories, entries, todayKey, onEntryValueChange }) {
  if (habits.length === 0) return null;

  return (
    <section className="space-y-3" aria-labelledby="period-habits-title">
      <div>
        <h2 id="period-habits-title" className="text-lg font-semibold">
          Metas por periodo
        </h2>
        <p className="text-sm text-muted-foreground">Suma tu avance de esta semana o de este mes sin afectar al progreso diario.</p>
      </div>
      <ul className="space-y-4" aria-label="Metas semanales y mensuales">
        {habits.map((habit) => (
          <li key={habit.id}>
            <HabitEntryCard
              habit={habit}
              customCategories={customCategories}
              value={getEntryValue(entries, habit.id, todayKey)}
              entries={entries}
              todayKey={todayKey}
              onValueChange={(value) => onEntryValueChange(habit.id, value)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Elige qué mostrar según si hay hábitos activos, programados y visibles hoy.
function TodayContent({ activeHabits, scheduledHabits, visibleHabits, customCategories, entries, todayKey, onEntryValueChange }) {
  if (activeHabits.length === 0) return <EmptyTodayState />;
  if (scheduledHabits.length === 0) return <NoScheduledTodayState />;
  if (visibleHabits.length === 0) return <AllCompletedHiddenState />;

  return (
    <TodayHabitList habits={visibleHabits} customCategories={customCategories} entries={entries} todayKey={todayKey} onEntryValueChange={onEntryValueChange} />
  );
}

// Renderiza el resumen diario y el registro cuantificable de los hábitos de hoy.
export function TodayPage() {
  const { habits, entries, updateTodayEntryValue } = useHabits();
  const { preference } = usePreferences();
  const todayKey = getTodayKey();
  const activeHabits = habits.filter((habit) => !habit.archived);
  const scheduledHabits = activeHabits.filter((habit) => isHabitScheduledOn(habit, todayKey));
  const periodHabits = activeHabits.filter(isPeriodHabit);
  const visibleHabits = preference.hideCompletedToday
    ? scheduledHabits.filter((habit) => !isHabitCompleted(habit, getEntryValue(entries, habit.id, todayKey)))
    : scheduledHabits;
  const progress = calculateDailyProgress(activeHabits, entries, todayKey);

  // Guarda el nuevo valor diario del hábito indicado.
  function handleEntryValueChange(habitId, value) {
    updateTodayEntryValue(habitId, value);
  }

  return (
    <section className="space-y-6">
      <TodayHeader todayKey={todayKey} userName={preference.userName} />
      <DailyProgress progress={progress} />
      <TodayContent
        activeHabits={activeHabits}
        scheduledHabits={scheduledHabits}
        visibleHabits={visibleHabits}
        customCategories={preference.customCategories}
        entries={entries}
        todayKey={todayKey}
        onEntryValueChange={handleEntryValueChange}
      />
      <PeriodHabitsSection
        habits={periodHabits}
        customCategories={preference.customCategories}
        entries={entries}
        todayKey={todayKey}
        onEntryValueChange={handleEntryValueChange}
      />
    </section>
  );
}
