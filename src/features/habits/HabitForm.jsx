import { useId, useState } from "react";

import { Pencil, Plus, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  ALL_WEEKDAYS,
  BINARY_HABIT_TYPE,
  CUSTOM_FREQUENCY,
  DAILY_FREQUENCY,
  QUANTIFIABLE_HABIT_TYPE,
} from "@/shared/constants/habitConstants";

import { usePreferences } from "../preferences/usePreferences";
import {
  CATEGORY_OPTIONS,
  FREQUENCY_OPTIONS,
  HABIT_TYPE_OPTIONS,
  WEEKDAY_OPTIONS,
  getTargetFieldConfig,
} from "./habitLabels";
import { useHabitForm } from "./useHabitForm";
import { useHabits } from "./useHabits";

// Construye los valores iniciales del formulario para crear o para editar un hábito.
function getInitialFormValues(habitToEdit) {
  if (!habitToEdit) {
    return {
      name: "",
      type: QUANTIFIABLE_HABIT_TYPE,
      targetValue: "",
      unit: "",
      category: "",
      frequency: DAILY_FREQUENCY,
      weekdays: [...ALL_WEEKDAYS],
    };
  }

  return {
    name: habitToEdit.name,
    type: habitToEdit.type ?? QUANTIFIABLE_HABIT_TYPE,
    targetValue: String(habitToEdit.targetValue),
    unit: habitToEdit.unit ?? "",
    category: habitToEdit.category,
    frequency: habitToEdit.frequency,
    weekdays: [...(habitToEdit.weekdays ?? [])],
  };
}

// Guarda el hábito validado creando uno nuevo o actualizando el editado.
function saveHabitForm({ values, habitToEdit, addHabit, updateHabit, onCancelEdit, resetForm, setSuccessMessage }) {
  if (habitToEdit) {
    updateHabit(habitToEdit.id, values);
    onCancelEdit?.();
    return;
  }

  addHabit(values);
  resetForm();
  setSuccessMessage("Hábito creado correctamente.");
}

// Muestra el mensaje de error asociado a un campo, si existe.
function FormFieldError({ id, message }) {
  if (!message) return null;

  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}

// Renderiza el campo para el nombre del hábito.
function HabitNameField({ idPrefix, value, error, onChange }) {
  const inputId = `${idPrefix}-name`;

  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>Nombre del hábito</Label>
      <Input
        id={inputId}
        placeholder="Ej.: Beber agua"
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
      />
      <FormFieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// Renderiza el campo para el objetivo o las veces por periodo.
function TargetValueField({ idPrefix, value, error, config, onChange }) {
  const inputId = `${idPrefix}-target`;

  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>{config.label}</Label>
      <Input
        id={inputId}
        type="number"
        min={config.min}
        max={config.max}
        step={config.step}
        inputMode="decimal"
        placeholder={config.placeholder}
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
      />
      <FormFieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// Renderiza el selector de tipo de hábito del formulario.
function HabitTypeField({ idPrefix, value, error, onChange }) {
  const inputId = `${idPrefix}-type`;

  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>Tipo de hábito</Label>
      <NativeSelect
        id={inputId}
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
      >
        {HABIT_TYPE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
      <FormFieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// Renderiza el campo opcional para la unidad del objetivo.
function HabitUnitField({ idPrefix, value, error, onChange }) {
  const inputId = `${idPrefix}-unit`;

  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>Unidad (opcional)</Label>
      <Input
        id={inputId}
        placeholder="Ej.: vasos, minutos, páginas"
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
      />
      <FormFieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// Renderiza el selector de categoría del hábito.
function HabitCategoryField({ idPrefix, value, error, options, onChange }) {
  const inputId = `${idPrefix}-category`;

  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>Categoría</Label>
      <NativeSelect
        id={inputId}
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
      >
        <option value="" disabled>
          Selecciona una categoría
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
      <FormFieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// Renderiza el selector de frecuencia del hábito.
function HabitFrequencyField({ idPrefix, value, error, onChange }) {
  const inputId = `${idPrefix}-frequency`;

  // Pasa el evento del campo al manejador del formulario.
  function handleChange(event) {
    onChange(event);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>Frecuencia</Label>
      <NativeSelect
        id={inputId}
        value={value}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
      >
        {FREQUENCY_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
      <FormFieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// Renderiza una casilla para elegir un día de la semana.
function WeekdayCheckbox({ option, isChecked, onToggleWeekday }) {
  // Comunica el día y su nuevo estado al manejador de días del formulario.
  function handleChange(event) {
    onToggleWeekday(option.value, event.target.checked);
  }

  return (
    <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
      <input type="checkbox" className="size-4 accent-primary" checked={isChecked} onChange={handleChange} />
      {option.label}
    </label>
  );
}

// Renderiza el grupo de días para una frecuencia personalizada.
function WeekdaySelector({ idPrefix, selectedWeekdays, error, onToggleWeekday }) {
  const errorId = `${idPrefix}-weekdays-error`;

  return (
    <fieldset className="space-y-2" aria-describedby={error ? errorId : undefined}>
      <legend className="text-sm font-medium">Días de la semana</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {WEEKDAY_OPTIONS.map((option) => (
          <WeekdayCheckbox
            key={option.value}
            option={option}
            isChecked={selectedWeekdays.includes(option.value)}
            onToggleWeekday={onToggleWeekday}
          />
        ))}
      </div>
      <FormFieldError id={errorId} message={error} />
    </fieldset>
  );
}

// Renderiza todos los campos del formulario de hábitos.
function HabitFormFields({ idPrefix, values, errors, categoryOptions, updateField, toggleWeekday }) {
  const targetConfig = getTargetFieldConfig(values.type, values.frequency);
  const isBinary = values.type === BINARY_HABIT_TYPE;

  return (
    <>
      <HabitNameField idPrefix={idPrefix} value={values.name} error={errors.name} onChange={updateField("name")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <HabitTypeField idPrefix={idPrefix} value={values.type} error={errors.type} onChange={updateField("type")} />
        <HabitFrequencyField idPrefix={idPrefix} value={values.frequency} error={errors.frequency} onChange={updateField("frequency")} />
      </div>
      {targetConfig ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TargetValueField idPrefix={idPrefix} value={values.targetValue} error={errors.targetValue} config={targetConfig} onChange={updateField("targetValue")} />
          {!isBinary ? (
            <HabitUnitField idPrefix={idPrefix} value={values.unit} error={errors.unit} onChange={updateField("unit")} />
          ) : null}
        </div>
      ) : null}
      <HabitCategoryField idPrefix={idPrefix} value={values.category} error={errors.category} options={categoryOptions} onChange={updateField("category")} />
      {values.frequency === CUSTOM_FREQUENCY ? (
        <WeekdaySelector idPrefix={idPrefix} selectedWeekdays={values.weekdays} error={errors.weekdays} onToggleWeekday={toggleWeekday} />
      ) : null}
    </>
  );
}

// Muestra el mensaje de confirmación tras crear un hábito.
function FormFeedback({ message }) {
  if (!message) return null;

  return (
    <p role="status" className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
      {message}
    </p>
  );
}

// Renderiza los botones de guardar y, al editar, de cancelar.
function HabitFormActions({ isEditing, onCancelEdit }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" className="w-full sm:w-auto">
        {isEditing ? <Save /> : <Plus />}
        {isEditing ? "Guardar cambios" : "Crear hábito"}
      </Button>
      {isEditing ? (
        <Button type="button" variant="outline" onClick={onCancelEdit} className="w-full sm:w-auto">
          Cancelar
        </Button>
      ) : null}
    </div>
  );
}

// Renderiza el formulario para crear un hábito o editar el indicado.
export function HabitForm({ habitToEdit = null, onCancelEdit }) {
  const { addHabit, updateHabit } = useHabits();
  const { preference } = usePreferences();
  // Ofrece primero las categorías personalizadas y después las incorporadas.
  const categoryOptions = [
    ...preference.customCategories.map((category) => ({ value: category.id, label: category.name })),
    ...CATEGORY_OPTIONS,
  ];
  const [successMessage, setSuccessMessage] = useState("");
  const idPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const formState = useHabitForm(getInitialFormValues(habitToEdit));
  const isEditing = Boolean(habitToEdit);

  // Valida el formulario y guarda el hábito si los datos son correctos.
  function handleSubmit(event) {
    event.preventDefault();
    if (Object.keys(formState.validateForm()).length > 0) return;
    saveHabitForm({ ...formState, habitToEdit, addHabit, updateHabit, onCancelEdit, setSuccessMessage });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isEditing ? <Pencil className="size-5" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
          {isEditing ? "Editar hábito" : "Crear un hábito"}
        </CardTitle>
        <CardDescription>
          {isEditing
            ? "Actualiza los datos, el tipo y la frecuencia del hábito."
            : "Define un hábito cuantificable o de sí/no, su categoría y su frecuencia."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <HabitFormFields idPrefix={idPrefix} categoryOptions={categoryOptions} {...formState} />
          <FormFeedback message={successMessage} />
          <HabitFormActions isEditing={isEditing} onCancelEdit={onCancelEdit} />
        </form>
      </CardContent>
    </Card>
  );
}
