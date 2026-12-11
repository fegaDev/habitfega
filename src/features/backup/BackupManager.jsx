import { useState } from "react";

import { Database, Download } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";
import { HABITS_SCHEMA_VERSION } from "@/services/storage/habitRepository";

import { buildBackup, getBackupFileName, parseBackup } from "./backupUtils";

// Descarga el contenido de la copia como archivo JSON en el navegador.
function downloadBackupFile(payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = downloadUrl;
  link.download = getBackupFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(downloadUrl);
}

// Muestra el error o el éxito de la última operación de copia.
function BackupFeedback({ errorMessage, successMessage }) {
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

// Renderiza el campo para elegir el archivo de copia a importar.
function ImportBackupField({ fileInputKey, onFileChange }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="backup-import-file">Importar copia de seguridad</Label>
      <Input
        key={fileInputKey}
        id="backup-import-file"
        type="file"
        accept=".json,application/json"
        onChange={onFileChange}
      />
      <p className="text-xs text-muted-foreground">
        Antes de reemplazar tus datos actuales verás un resumen y tendrás que confirmar.
      </p>
    </div>
  );
}

// Renderiza la confirmación previa a reemplazar los datos con la copia importada.
function ImportConfirmDialog({ pendingImport, onCancel, onConfirm }) {
  // Cancela la importación si el diálogo se cierra sin confirmar.
  function handleOpenChange(isOpen) {
    if (!isOpen) onCancel();
  }

  const habitsCount = pendingImport.habitsState.habits.length;
  const entriesCount = pendingImport.habitsState.entries.length;
  const preferencesText = pendingImport.preferences ? " y tus preferencias actuales" : "";

  return (
    <AlertDialog open onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Importar esta copia?</AlertDialogTitle>
          <AlertDialogDescription>
            Se reemplazarán tus datos actuales por {habitsCount} hábitos y {entriesCount} registros{preferencesText}. Esta
            acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Sí, importar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Renderiza la exportación e importación de una copia completa de los datos.
export function BackupManager() {
  const { habits, entries, replaceHabitsState } = useHabits();
  const { preference, updatePreferences } = usePreferences();
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [pendingImport, setPendingImport] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  // Exporta hábitos, registros y preferencias a un archivo JSON descargable.
  function handleExport() {
    const habitsState = { version: HABITS_SCHEMA_VERSION, habits, entries };
    downloadBackupFile(buildBackup(habitsState, preference));
    setErrorMessage("");
    setSuccessMessage("Copia exportada correctamente.");
  }

  // Lee y valida el archivo elegido, dejándolo pendiente de confirmación.
  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const parsedImport = parseBackup(await file.text());
      setPendingImport(parsedImport);
      setErrorMessage("");
      setSuccessMessage("");
    } catch (error) {
      setPendingImport(null);
      setErrorMessage(error.message);
      setSuccessMessage("");
    }
    setFileInputKey((currentKey) => currentKey + 1);
  }

  // Descarta la copia pendiente sin modificar los datos actuales.
  function handleCancelImport() {
    setPendingImport(null);
  }

  // Reemplaza los datos actuales por la copia confirmada.
  function handleConfirmImport() {
    replaceHabitsState(pendingImport.habitsState);
    if (pendingImport.preferences) updatePreferences(pendingImport.preferences);
    setPendingImport(null);
    setSuccessMessage("Copia importada correctamente.");
    setErrorMessage("");
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="size-5" aria-hidden="true" />
            Copia de seguridad
          </CardTitle>
          <CardDescription>Guarda tus hábitos y preferencias en un archivo o restaura una copia anterior.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-medium">Exportar</p>
            <p className="text-sm text-muted-foreground">Descarga un JSON con tus hábitos, registros y preferencias.</p>
            <Button type="button" onClick={handleExport}>
              <Download />
              Exportar copia
            </Button>
          </div>
          <ImportBackupField fileInputKey={fileInputKey} onFileChange={handleFileChange} />
          <BackupFeedback errorMessage={errorMessage} successMessage={successMessage} />
        </CardContent>
      </Card>
      {pendingImport ? (
        <ImportConfirmDialog pendingImport={pendingImport} onCancel={handleCancelImport} onConfirm={handleConfirmImport} />
      ) : null}
    </>
  );
}
