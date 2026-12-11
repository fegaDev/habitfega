import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const HASH_ALGORITHM = "scrypt";
const HASH_VERSION = "v1";
const SALT_BYTES = 16;
const KEY_LENGTH = 64;

// Genera un hash de contraseña con sal aleatoria usando scrypt de Node.
export async function hashPassword(password) {
  const salt = randomBytes(SALT_BYTES);
  const derivedKey = await scryptAsync(password, salt, KEY_LENGTH);

  return [HASH_ALGORITHM, HASH_VERSION, salt.toString("hex"), derivedKey.toString("hex")].join(":");
}

// Comprueba una contraseña contra un hash scrypt guardado, en tiempo constante.
export async function verifyPassword(password, storedHash) {
  const parts = typeof storedHash === "string" ? storedHash.split(":") : [];
  const [algorithm, version, saltHex, derivedHex] = parts;

  if (algorithm !== HASH_ALGORITHM || version !== HASH_VERSION || !saltHex || !derivedHex) return false;

  const expectedKey = Buffer.from(derivedHex, "hex");
  if (expectedKey.length === 0) return false;

  const salt = Buffer.from(saltHex, "hex");
  const candidateKey = await scryptAsync(password, salt, expectedKey.length);

  return candidateKey.length === expectedKey.length && timingSafeEqual(candidateKey, expectedKey);
}
