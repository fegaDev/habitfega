import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { savePreferences } from "@/services/storage/preferencesRepository";
import { emitStorageError } from "@/services/storage/storageEvents";

import { StorageWarning } from "./StorageWarning";

// Comprueba el aviso visible ante fallos de almacenamiento local.
describe("aviso de almacenamiento", () => {
  // Verifica que un evento de error de almacenamiento muestra un aviso descartable.
  it("muestra el aviso al emitir un error de almacenamiento", async () => {
    render(<StorageWarning />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    emitStorageError("preferences");

    expect(await screen.findByRole("alert")).toHaveTextContent(/no se han podido guardar/i);
  });

  // Verifica que guardar preferencias propaga el error cuando LocalStorage falla.
  it("emite el evento cuando falla el guardado", () => {
    const listener = vi.fn();
    window.addEventListener("habitflow:storage-error", listener);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Cuota superada");
    });

    expect(savePreferences({ version: 2, theme: "light", startPage: "today", userName: "", hideCompletedToday: false, customCategories: [] })).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    vi.restoreAllMocks();
    window.removeEventListener("habitflow:storage-error", listener);
  });
});
