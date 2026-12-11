import { useState } from "react";

import { ListTodo, Search } from "lucide-react";

import { IconBadge } from "@/components/shared/IconBadge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

import { usePreferences } from "../preferences/usePreferences";
import { CustomCategoryManager } from "./CustomCategoryManager";
import { HabitForm } from "./HabitForm";
import { HabitList } from "./HabitList";
import { getAllCategoryOptions } from "./habitLabels";
import { useHabits } from "./useHabits";

// Filtra hábitos por texto de búsqueda y categoría seleccionada.
function filterHabits(habits, searchQuery, categoryFilter) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return habits.filter((habit) => {
    const matchesCategory = categoryFilter === "all" || habit.category === categoryFilter;
    const matchesQuery = !normalizedQuery || habit.name.toLowerCase().includes(normalizedQuery);

    return matchesCategory && matchesQuery;
  });
}

// Renderiza los controles de búsqueda y filtro por categoría.
function HabitsFilters({ searchQuery, categoryFilter, customCategories, onSearchChange, onCategoryChange }) {
  // Extrae el texto de búsqueda introducido por el usuario.
  function handleSearchChange(event) {
    onSearchChange(event.target.value);
  }

  // Extrae la categoría elegida en el filtro.
  function handleCategoryChange(event) {
    onCategoryChange(event.target.value);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
      <div className="space-y-2">
        <Label htmlFor="habit-search">Buscar hábitos</Label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="habit-search"
            placeholder="Buscar por nombre…"
            value={searchQuery}
            onChange={handleSearchChange}
            className="pl-9"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="habit-category-filter">Filtrar por categoría</Label>
        <NativeSelect id="habit-category-filter" value={categoryFilter} onChange={handleCategoryChange}>
          {getAllCategoryOptions(customCategories).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}

// Renderiza el título de la pantalla de gestión de hábitos.
function HabitsHeader() {
  return (
    <div className="flex items-center gap-3">
      <IconBadge>
        <ListTodo className="size-5" aria-hidden="true" />
      </IconBadge>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Mis hábitos</h1>
        <p className="text-muted-foreground">Crea y gestiona tus hábitos diarios y personalizados.</p>
      </div>
    </div>
  );
}

// Renderiza creación, categorías, filtros y gestión de hábitos activos y archivados.
export function HabitsPage() {
  const { habits } = useHabits();
  const { preference } = usePreferences();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const isFiltering = Boolean(searchQuery.trim()) || categoryFilter !== "all";
  const activeHabits = filterHabits(habits.filter((habit) => !habit.archived), searchQuery, categoryFilter);
  const archivedHabits = filterHabits(habits.filter((habit) => habit.archived), searchQuery, categoryFilter);

  return (
    <section className="space-y-6">
      <HabitsHeader />
      <HabitForm />
      <CustomCategoryManager />
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Gestión de hábitos</h2>
        <HabitsFilters
          searchQuery={searchQuery}
          categoryFilter={categoryFilter}
          customCategories={preference.customCategories}
          onSearchChange={setSearchQuery}
          onCategoryChange={setCategoryFilter}
        />
        <HabitList activeHabits={activeHabits} archivedHabits={archivedHabits} isFiltering={isFiltering} />
        {isFiltering && activeHabits.length === 0 && archivedHabits.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ningún hábito coincide con la búsqueda o el filtro actuales.</p>
        ) : null}
      </div>
    </section>
  );
}
