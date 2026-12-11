import { useState } from "react";

import { Archive, ArchiveRestore, ListTodo, Pencil, Trash2 } from "lucide-react";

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
import { cn } from "@/lib/utils";

import { usePreferences } from "../preferences/usePreferences";
import { HabitForm } from "./HabitForm";
import { HabitCategoryIcon } from "./habitCategoryIcons";
import { formatHabitSchedule, getCategoryLabel } from "./habitLabels";
import { formatHabitTarget } from "./habitUtils";
import { useHabits } from "./useHabits";

// Gestiona la edición en línea y las acciones de archivar, restaurar y eliminar.
function useHabitManagement() {
  const { setHabitArchived, deleteHabit } = useHabits();
  const [editingHabitId, setEditingHabitId] = useState(null);

  // Abre el formulario de edición del hábito indicado.
  function handleEdit(habit) {
    setEditingHabitId(habit.id);
  }

  // Cierra el formulario de edición sin guardar cambios.
  function handleCancelEdit() {
    setEditingHabitId(null);
  }

  // Archiva el hábito cerrando su edición si estaba abierta.
  function handleArchive(habitId) {
    setHabitArchived(habitId, true);
    setEditingHabitId((currentId) => (currentId === habitId ? null : currentId));
  }

  // Restaura un hábito archivado a la lista de activos.
  function handleRestore(habitId) {
    setHabitArchived(habitId, false);
  }

  // Elimina el hábito y limpia la edición si era el hábito abierto.
  function handleDelete(habitId) {
    deleteHabit(habitId);
    setEditingHabitId((currentId) => (currentId === habitId ? null : currentId));
  }

  return { editingHabitId, handleEdit, handleCancelEdit, handleArchive, handleRestore, handleDelete };
}

// Renderiza el botón para editar un hábito activo.
function EditHabitButton({ habit, onEdit }) {
  // Solicita la edición del hábito al hacer clic.
  function handleClick() {
    onEdit(habit);
  }

  return (
    <Button type="button" size="sm" variant="outline" onClick={handleClick} aria-label={`Editar ${habit.name}`}>
      <Pencil />
      Editar
    </Button>
  );
}

// Renderiza el botón para archivar un hábito activo.
function ArchiveHabitButton({ habit, onArchive }) {
  // Solicita archivar el hábito al hacer clic.
  function handleClick() {
    onArchive(habit.id);
  }

  return (
    <Button type="button" size="sm" variant="ghost" onClick={handleClick} aria-label={`Archivar ${habit.name}`}>
      <Archive />
      Archivar
    </Button>
  );
}

// Renderiza el botón para restaurar un hábito archivado.
function RestoreHabitButton({ habit, onRestore }) {
  // Solicita restaurar el hábito al hacer clic.
  function handleClick() {
    onRestore(habit.id);
  }

  return (
    <Button type="button" size="sm" variant="outline" onClick={handleClick} aria-label={`Restaurar ${habit.name}`}>
      <ArchiveRestore />
      Restaurar
    </Button>
  );
}

// Renderiza el diálogo de confirmación antes de eliminar un hábito.
function HabitDeleteDialog({ habit, onDelete }) {
  // Confirma la eliminación permanente del hábito y su historial.
  function handleConfirmDelete() {
    onDelete(habit.id);
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" size="sm" variant="ghost" aria-label={`Eliminar ${habit.name}`}>
          <Trash2 />
          Eliminar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar «{habit.name}»?</AlertDialogTitle>
          <AlertDialogDescription>
            Se eliminarán el hábito y todo su historial de registros. Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive text-white hover:bg-destructive/90">
            Sí, eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Renderiza las acciones disponibles según si el hábito está archivado o no.
function HabitActions({ habit, onEdit, onArchive, onRestore, onDelete }) {
  return (
    <div className="flex flex-wrap gap-2">
      {habit.archived ? (
        <RestoreHabitButton habit={habit} onRestore={onRestore} />
      ) : (
        <>
          <EditHabitButton habit={habit} onEdit={onEdit} />
          <ArchiveHabitButton habit={habit} onArchive={onArchive} />
        </>
      )}
      <HabitDeleteDialog habit={habit} onDelete={onDelete} />
    </div>
  );
}

// Renderiza el resumen de un hábito con su categoría, frecuencia y acciones.
function HabitSummaryItem({ habit, customCategories, isEditing, onCancelEdit, actions }) {
  if (isEditing) {
    return (
      <li>
        <HabitForm habitToEdit={habit} onCancelEdit={onCancelEdit} />
      </li>
    );
  }

  return (
    <li className="space-y-4 rounded-xl border bg-card px-4 py-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{habit.name}</p>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <HabitCategoryIcon category={habit.category} customCategories={customCategories} className="size-4 shrink-0" />
            {getCategoryLabel(habit.category, customCategories)} · {formatHabitSchedule(habit)}
          </p>
          {habit.archived ? (
            <span className="mt-2 inline-block rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Archivado
            </span>
          ) : null}
        </div>
        <span className={cn("shrink-0 font-medium", habit.archived && "text-muted-foreground")}>
          {formatHabitTarget(habit)}
        </span>
      </div>
      <HabitActions habit={habit} {...actions} />
    </li>
  );
}

// Renderiza una sección de la lista (activos o archivados) con su estado vacío.
function HabitListSection({ icon, title, habits, customCategories, emptyMessage, editingHabitId, actions, onCancelEdit }) {
  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 font-semibold">
        {icon}
        {title}
      </h3>
      {habits.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <ul className="space-y-3" aria-label={title}>
          {habits.map((habit) => (
            <HabitSummaryItem
              key={habit.id}
              habit={habit}
              customCategories={customCategories}
              isEditing={editingHabitId === habit.id}
              onCancelEdit={onCancelEdit}
              actions={actions}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

// Renderiza los hábitos activos y archivados con sus acciones de gestión.
export function HabitList({ activeHabits, archivedHabits, isFiltering = false }) {
  const management = useHabitManagement();
  const { preference } = usePreferences();
  const actions = {
    onEdit: management.handleEdit,
    onArchive: management.handleArchive,
    onRestore: management.handleRestore,
    onDelete: management.handleDelete,
  };

  return (
    <div className="space-y-8">
      <HabitListSection
        icon={<ListTodo className="size-4" aria-hidden="true" />}
        title="Activos"
        habits={activeHabits}
        customCategories={preference.customCategories}
        emptyMessage={isFiltering ? "Ningún hábito activo coincide con el filtro." : "Todavía no tienes hábitos activos. Crea el primero con el formulario anterior."}
        editingHabitId={management.editingHabitId}
        actions={actions}
        onCancelEdit={management.handleCancelEdit}
      />
      <HabitListSection
        icon={<Archive className="size-4" aria-hidden="true" />}
        title="Archivados"
        habits={archivedHabits}
        customCategories={preference.customCategories}
        emptyMessage={isFiltering ? "Ningún hábito archivado coincide con el filtro." : "No tienes hábitos archivados."}
        editingHabitId={management.editingHabitId}
        actions={actions}
        onCancelEdit={management.handleCancelEdit}
      />
    </div>
  );
}
