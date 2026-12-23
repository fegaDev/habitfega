import { buildBackup, getBackupFileName, parseBackup } from "./backupUtils";

// Crea un estado de hábitos válido para construir copias de prueba.
function createHabitsState() {
  return {
    version: 3,
    habits: [
      {
        id: "habit-1",
        name: "Beber agua",
        type: "quantifiable",
        targetValue: 8,
        unit: "vasos",
        category: "health",
        frequency: "daily",
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        archived: false,
        createdAt: "2026-12-01",
      },
    ],
    entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 }],
  };
}

// Crea unas preferencias válidas para construir copias de prueba.
function createPreferences() {
  return {
    version: 2,
    theme: "dark",
    startPage: "analysis",
    userName: "Alex",
    hideCompletedToday: true,
    customCategories: [{ id: "custom-music", name: "Música", icon: "music" }],
  };
}

// Comprueba la construcción y validación de copias de seguridad.
describe("copias de seguridad", () => {
  // Verifica que el nombre del archivo incluye la fecha local indicada.
  it("genera el nombre de archivo con la fecha", () => {
    expect(getBackupFileName(new Date(2026, 11, 7))).toBe("habitflow-backup-2026-12-07.json");
  });

  // Verifica que una copia construida vuelve a leerse sin pérdidas.
  it("lee una copia construida conservando hábitos y preferencias", () => {
    const backupText = JSON.stringify(buildBackup(createHabitsState(), createPreferences()));

    const parsedBackup = parseBackup(backupText);

    expect(parsedBackup.habitsState).toEqual(createHabitsState());
    expect(parsedBackup.preferences).toEqual(createPreferences());
  });

  // Verifica que un JSON corrupto produce un error comprensible.
  it("rechaza un archivo que no es JSON válido", () => {
    expect(() => parseBackup("{esto no es json")).toThrow(/JSON válido/);
  });

  // Verifica que un archivo de otra aplicación se rechaza.
  it("rechaza un archivo que no es una copia de HabitFlow", () => {
    expect(() => parseBackup(JSON.stringify({ app: "otra-app", backupVersion: 1 }))).toThrow(/no es una copia/);
  });

  // Verifica que una versión de copia futura se rechaza.
  it("rechaza una versión de copia no compatible", () => {
    const futureBackup = { ...buildBackup(createHabitsState(), createPreferences()), backupVersion: 99 };

    expect(() => parseBackup(JSON.stringify(futureBackup))).toThrow(/no es compatible/);
  });

  // Verifica que una copia de la Fase 1 se migra al importar sus hábitos.
  it("migra los hábitos de una copia antigua a la versión actual", () => {
    const legacyBackup = buildBackup(
      {
        version: 1,
        habits: [
          {
            id: "habit-1",
            name: "Beber agua",
            targetValue: 8,
            unit: "vasos",
            frequency: "daily",
            createdAt: "2026-12-01",
          },
        ],
        entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8 }],
      },
      createPreferences(),
    );

    const parsedBackup = parseBackup(JSON.stringify(legacyBackup));

    expect(parsedBackup.habitsState.version).toBe(3);
    expect(parsedBackup.habitsState.habits[0].type).toBe("quantifiable");
    expect(parsedBackup.habitsState.habits[0].weekdays).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(parsedBackup.habitsState.entries[0].targetValue).toBe(8);
  });
});
