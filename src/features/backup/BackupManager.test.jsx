import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";

import { HabitProvider } from "@/features/habits/HabitProvider";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { saveHabitState } from "@/services/storage/habitRepository";
import { savePreferences } from "@/services/storage/preferencesRepository";

import { BackupManager } from "./BackupManager";
import { buildBackup } from "./backupUtils";

// Guarda un hábito actual que la importación debe reemplazar.
function seedCurrentHabit() {
  saveHabitState({
    version: 2,
    habits: [
      {
        id: "habit-old",
        name: "Hábito actual",
        targetValue: 1,
        unit: "",
        category: "health",
        frequency: "daily",
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        archived: false,
        createdAt: "2026-12-01",
      },
    ],
    entries: [],
  });
}

// Guarda unas preferencias actuales reconocibles tras la importación.
function seedCurrentPreferences() {
  savePreferences({
    version: 2,
    theme: "light",
    startPage: "today",
    userName: "Actual",
    hideCompletedToday: false,
    customCategories: [],
  });
}

// Construye el texto JSON de una copia con un hábito y un registro.
function createBackupText() {
  return JSON.stringify(
    buildBackup(
      {
        version: 2,
        habits: [
          {
            id: "habit-new",
            name: "Hábito importado",
            targetValue: 8,
            unit: "vasos",
            category: "health",
            frequency: "daily",
            weekdays: [1, 2, 3, 4, 5, 6, 7],
            archived: false,
            createdAt: "2026-12-01",
          },
        ],
        entries: [{ id: "entry-1", habitId: "habit-new", date: "2026-12-01", value: 8, targetValue: 8 }],
      },
      {
        version: 2,
        theme: "dark",
        startPage: "analysis",
        userName: "Importado",
        hideCompletedToday: true,
        customCategories: [],
      },
    ),
  );
}

// Renderiza el gestor de copias con todos los proveedores necesarios.
function renderManager() {
  return render(
    <PreferencesProvider>
      <HabitProvider>
        <BackupManager />
      </HabitProvider>
    </PreferencesProvider>,
  );
}

// Comprueba la exportación, la importación confirmada y los errores de lectura.
describe("gestor de copias de seguridad", () => {
  // Limpia LocalStorage y los dobles de prueba entre pruebas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Restaura los dobles de URL y enlaces usados al exportar.
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Verifica que exportar genera una descarga con el contenido actual.
  it("exporta una copia descargable con los datos actuales", async () => {
    seedCurrentHabit();
    seedCurrentPreferences();

    let downloadedBlob = null;
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      downloadedBlob = blob;
      return "blob:mock";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    renderManager();
    fireEvent.click(screen.getByRole("button", { name: /exportar copia/i }));

    expect(screen.getByRole("status")).toHaveTextContent("Copia exportada correctamente.");
    const exportedBackup = JSON.parse(await downloadedBlob.text());
    expect(exportedBackup).toMatchObject({ app: "habitflow", backupVersion: 1 });
    expect(exportedBackup.habitsState.habits[0].name).toBe("Hábito actual");
    expect(exportedBackup.preferences.userName).toBe("Actual");
  });

  // Verifica que importar pide confirmación y reemplaza hábitos y preferencias.
  it("importa una copia tras la confirmación", async () => {
    seedCurrentHabit();
    seedCurrentPreferences();
    renderManager();

    const file = new File([createBackupText()], "copia.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Importar copia de seguridad"), { target: { files: [file] } });

    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText(/1 hábitos y 1 registros/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /sí, importar/i }));

    expect(screen.getByRole("status")).toHaveTextContent("Copia importada correctamente.");
    const persistedHabits = JSON.parse(localStorage.getItem("habitflow:v3"));
    expect(persistedHabits.habits[0].name).toBe("Hábito importado");
    const persistedPreferences = JSON.parse(localStorage.getItem("habitflow:preferences:v2"));
    expect(persistedPreferences).toMatchObject({ theme: "dark", userName: "Importado" });
  });

  // Verifica que un archivo inválido muestra un error sin tocar los datos.
  it("muestra un error si el archivo no es una copia válida", async () => {
    seedCurrentHabit();
    renderManager();

    const file = new File(["esto no es json"], "copia.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Importar copia de seguridad"), { target: { files: [file] } });

    expect(await screen.findByRole("alert")).toHaveTextContent(/JSON válido/);
    expect(JSON.parse(localStorage.getItem("habitflow:v3")).habits[0].name).toBe("Hábito actual");
  });
});
