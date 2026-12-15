import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isDatabaseUnavailableError, isTransientDbError, withTransientRetry } from "../src/lib/prisma.js";

// Comprueba el reintento ante caídas transitorias del pooler de la base de datos.
describe("reintento ante errores transitorios", () => {
  // Verifica que una operación que falla una vez con P1001 se repite con éxito.
  it("reintenta una vez tras un P1001 y devuelve el resultado", async () => {
    let attempts = 0;
    const result = await withTransientRetry(async () => {
      attempts += 1;

      if (attempts === 1) {
        const error = new Error("Can't reach database server");
        error.errorCode = "P1001";
        throw error;
      }

      return "ok";
    });

    assert.equal(result, "ok");
    assert.equal(attempts, 2);
  });

  // Verifica que los errores no transitorios se propagan sin reintentar.
  it("no reintenta errores no transitorios", async () => {
    let attempts = 0;
    const conflictError = new Error("Unique constraint failed");
    conflictError.code = "P2002";

    await assert.rejects(
      withTransientRetry(async () => {
        attempts += 1;
        throw conflictError;
      }),
      (error) => error.code === "P2002",
    );
    assert.equal(attempts, 1);
  });

  // Verifica la detección de errores transitorios por código y por mensaje.
  it("detecta errores transitorios por código y por mensaje", () => {
    assert.equal(isTransientDbError({ errorCode: "P1017" }), true);
    assert.equal(isTransientDbError(new Error("Can't reach database server at host")), true);
    assert.equal(isTransientDbError(new Error("Validation failed")), false);
  });

  // Verifica que los fallos de conexión de inicialización también se tratan como base no disponible.
  it("detecta errores de inicialización y tenants inexistentes", () => {
    const initError = new Error("Invalid `prisma.user.findUnique()` invocation");

    initError.name = "PrismaClientInitializationError";
    initError.message = "Error querying the database: FATAL: (ENOTFOUND) tenant/user postgres.abc not found";

    assert.equal(isDatabaseUnavailableError(initError), true);
    assert.equal(isDatabaseUnavailableError({ errorCode: "P1001" }), true);
    assert.equal(isDatabaseUnavailableError(new Error("Validation failed")), false);
  });
});
