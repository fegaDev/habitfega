import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hashPassword, verifyPassword } from "../src/services/passwordService.js";

// Comprueba el hash y la verificación de contraseñas con scrypt.
describe("servicio de contraseñas", () => {
  // Verifica que el hash no contiene la contraseña y sí la verifica.
  it("genera un hash verificable distinto de la contraseña", async () => {
    const storedHash = await hashPassword("password123");

    assert.notEqual(storedHash, "password123");
    assert.match(storedHash, /^scrypt:v1:/);
    assert.equal(await verifyPassword("password123", storedHash), true);
  });

  // Verifica que una contraseña distinta y un hash corrupto no verifican.
  it("rechaza contraseñas incorrectas y hashes corruptos", async () => {
    const storedHash = await hashPassword("password123");

    assert.equal(await verifyPassword("otra-password", storedHash), false);
    assert.equal(await verifyPassword("password123", "hash-basura"), false);
    assert.equal(await verifyPassword("password123", null), false);
  });
});
