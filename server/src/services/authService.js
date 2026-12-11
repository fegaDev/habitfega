import { createHttpError } from "../utils/httpError.js";
import { hashPassword, verifyPassword } from "./passwordService.js";
import { signToken } from "./tokenService.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_DISPLAY_NAME_LENGTH = 80;

// Normaliza y valida un correo electrónico para registro o acceso.
function normalizeEmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";

  if (!EMAIL_PATTERN.test(email)) {
    throw createHttpError(400, "VALIDATION_ERROR", "El correo electrónico no es válido.");
  }

  return email;
}

// Valida la longitud de una contraseña sin devolverla en ningún mensaje.
function validatePassword(value) {
  if (typeof value !== "string" || value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    throw createHttpError(400, "VALIDATION_ERROR", `La contraseña debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`);
  }

  return value;
}

// Valida el nombre visible opcional y devuelve su valor recortado.
function validateDisplayName(value) {
  const displayName = typeof value === "string" ? value.trim() : "";

  if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    throw createHttpError(400, "VALIDATION_ERROR", "El nombre visible es demasiado largo.");
  }

  return displayName || null;
}

// Devuelve solo los datos públicos de una persona usuaria.
function toPublicUser(user) {
  return { id: user.id, email: user.email, displayName: user.displayName };
}

// Registra una persona usuaria nueva y devuelve sus datos públicos y un token.
export async function registerUser(prisma, body) {
  const email = normalizeEmail(body?.email);
  const password = validatePassword(body?.password);
  const displayName = validateDisplayName(body?.name);

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw createHttpError(409, "CONFLICT", "Ya existe una cuenta con ese correo electrónico.");

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({ data: { email, passwordHash, displayName } });

  return { user: toPublicUser(user), token: signToken(user) };
}

// Autentica con correo y contraseña, devolviendo los datos públicos y un token.
export async function loginUser(prisma, body) {
  const email = normalizeEmail(body?.email);
  const password = validatePassword(body?.password);
  const user = await prisma.user.findUnique({ where: { email } });
  const isPasswordValid = user ? await verifyPassword(password, user.passwordHash) : false;

  if (!user || !isPasswordValid) {
    throw createHttpError(401, "UNAUTHORIZED", "Credenciales no válidas.");
  }

  return { user: toPublicUser(user), token: signToken(user) };
}

// Devuelve los datos públicos del usuario indicado por su identificador.
export async function getUserById(prisma, userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) throw createHttpError(401, "UNAUTHORIZED", "La cuenta ya no existe.");

  return toPublicUser(user);
}
