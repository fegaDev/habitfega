import { useState } from "react";

import { Plus, Tags, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  DEFAULT_CUSTOM_CATEGORY_ICON,
  MAX_CUSTOM_CATEGORY_NAME_LENGTH,
} from "@/shared/constants/habitConstants";
import { createUniqueId } from "@/shared/utils/id";

import { usePreferences } from "../preferences/usePreferences";
import { CustomCategoryIcon } from "./habitCategoryIcons";
import { CATEGORY_OPTIONS, CUSTOM_CATEGORY_ICON_OPTIONS } from "./habitLabels";
import { useHabits } from "./useHabits";

// Valida el nombre de una categoría nueva frente a las existentes y devuelve su error o null.
function validateCustomCategoryName(name, customCategories) {
  const trimmedName = name.trim();
  const normalizedName = trimmedName.toLowerCase();
  const builtInNames = CATEGORY_OPTIONS.map((option) => option.label.toLowerCase());
  const customNames = customCategories.map((category) => category.name.toLowerCase());

  if (!trimmedName) return "El nombre de la categoría es obligatorio.";
  if (trimmedName.length > MAX_CUSTOM_CATEGORY_NAME_LENGTH) {
    return `El nombre no puede superar los ${MAX_CUSTOM_CATEGORY_NAME_LENGTH} caracteres.`;
  }
  if (builtInNames.includes(normalizedName) || customNames.includes(normalizedName)) {
    return "Ya existe una categoría con ese nombre.";
  }

  return null;
}

// Muestra un mensaje de error o de éxito del gestor de categorías.
function CategoryManagerFeedback({ errorMessage, successMessage }) {
  if (errorMessage) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {errorMessage}
      </p>
    );
  }
  if (!successMessage) return null;

  return (
    <p role="status" className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
      {successMessage}
    </p>
  );
}

// Renderiza el formulario para crear una categoría personalizada.
function CustomCategoryForm({ name, icon, errorMessage, successMessage, onNameChange, onIconChange, onSubmit }) {
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="custom-category-name">Nombre de la categoría</Label>
          <Input
            id="custom-category-name"
            placeholder="Ej.: Música"
            value={name}
            onChange={onNameChange}
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? "custom-category-error" : undefined}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="custom-category-icon">Icono de la categoría</Label>
          <NativeSelect id="custom-category-icon" value={icon} onChange={onIconChange}>
            {CUSTOM_CATEGORY_ICON_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <CategoryManagerFeedback errorMessage={errorMessage} successMessage={successMessage} />
      <Button type="submit" className="w-full sm:w-auto">
        <Plus />
        Crear categoría
      </Button>
    </form>
  );
}

// Renderiza una categoría personalizada con su uso y acción de borrado.
function CustomCategoryItem({ category, usageCount, onDelete }) {
  // Solicita borrar la categoría al hacer clic.
  function handleDelete() {
    onDelete(category.id);
  }

  const usageText = usageCount === 1 ? "1 hábito" : `${usageCount} hábitos`;
  const deleteTitle = usageCount > 0 ? "Primero cambia la categoría de estos hábitos" : undefined;

  return (
    <li className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <CustomCategoryIcon icon={category.icon} className="size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="truncate font-medium">{category.name}</p>
          <p className="text-sm text-muted-foreground">{usageText}</p>
        </div>
      </div>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        onClick={handleDelete}
        disabled={usageCount > 0}
        title={deleteTitle}
        aria-label={`Eliminar categoría ${category.name}`}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

// Renderiza el gestor de categorías personalizadas de la página de hábitos.
export function CustomCategoryManager() {
  const { preference, updatePreferences } = usePreferences();
  const { habits } = useHabits();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(DEFAULT_CUSTOM_CATEGORY_ICON);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Actualiza el nombre escrito y limpia los mensajes anteriores.
  function handleNameChange(event) {
    setName(event.target.value);
    setErrorMessage("");
    setSuccessMessage("");
  }

  // Actualiza el icono elegido para la categoría nueva.
  function handleIconChange(event) {
    setIcon(event.target.value);
  }

  // Crea la categoría personalizada si el nombre es válido y no está duplicado.
  function handleCreateCategory(event) {
    event.preventDefault();
    const validationError = validateCustomCategoryName(name, preference.customCategories);

    if (validationError) {
      setErrorMessage(validationError);
      setSuccessMessage("");
      return;
    }

    const category = { id: `custom-${createUniqueId()}`, name: name.trim(), icon };
    updatePreferences({ ...preference, customCategories: [...preference.customCategories, category] });
    setName("");
    setIcon(DEFAULT_CUSTOM_CATEGORY_ICON);
    setErrorMessage("");
    setSuccessMessage("Categoría creada correctamente.");
  }

  // Elimina una categoría personalizada que ya no está en uso.
  function handleDeleteCategory(categoryId) {
    const remainingCategories = preference.customCategories.filter((category) => category.id !== categoryId);
    updatePreferences({ ...preference, customCategories: remainingCategories });
    setSuccessMessage("Categoría eliminada correctamente.");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tags className="size-5" aria-hidden="true" />
          Categorías personalizadas
        </CardTitle>
        <CardDescription>Crea tus propias categorías y úsalas al crear o editar hábitos.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <CustomCategoryForm
          name={name}
          icon={icon}
          errorMessage={errorMessage}
          successMessage={successMessage}
          onNameChange={handleNameChange}
          onIconChange={handleIconChange}
          onSubmit={handleCreateCategory}
        />
        {preference.customCategories.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no tienes categorías personalizadas.</p>
        ) : (
          <ul className="space-y-2" aria-label="Categorías personalizadas creadas">
            {preference.customCategories.map((category) => (
              <CustomCategoryItem
                key={category.id}
                category={category}
                usageCount={habits.filter((habit) => habit.category === category.id).length}
                onDelete={handleDeleteCategory}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
