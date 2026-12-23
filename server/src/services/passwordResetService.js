import { createHash, randomBytes } from "node:crypto";

import { createHttpError } from "../utils/httpError.js";
import { getAppUrl, sendPasswordResetEmail } from "./emailService.js";
import { hashPassword } from "./passwordService.js";

const RESET_TOKEN_BYTES = 32;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Normaliza y valida el correo recibido para solicitar el restablecimiento.
function normalizeEmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";

  if (!EMAIL_PATTERN.test(email)) {
    throw createHttpError(400, "VALIDATION_ERROR", "El correo electrónico no es válido.");
  }

  return email;
}

// Valida la nueva contraseña sin devolverla en los mensajes de error.
function validateNewPassword(value) {
  if (typeof value !== "string" || value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    throw createHttpError(
      400,
      "VALIDATION_ERROR",
      `La contraseña debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`,
    );
  }

  return value;
}

// Calcula el hash SHA-256 del token para no almacenarlo en claro.
export function hashResetToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

// Crea un token de restablecimiento y envía el correo si la cuenta existe.
export async function requestPasswordReset(prisma, body) {
  const email = normalizeEmail(body?.email);
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) return { requested: true };

  const token = randomBytes(RESET_TOKEN_BYTES).toString("hex");
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  const now = new Date();

  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: now },
  });
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashResetToken(token), expiresAt },
  });

  const resetUrl = `${getAppUrl()}/reset-password?token=${token}`;

  try {
    await sendPasswordResetEmail({ to: email, resetUrl });
  } catch (error) {
    console.warn("No se ha podido enviar el correo de restablecimiento:", error.message);
  }

  return { requested: true };
}

// Busca un token vigente y no usado, o lanza un 400 genérico.
async function findValidResetToken(prisma, token) {
  if (typeof token !== "string" || token.length < 32) {
    throw createHttpError(400, "VALIDATION_ERROR", "El enlace de restablecimiento no es válido.");
  }

  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(token) } });
  const isExpired = record ? record.expiresAt.getTime() <= Date.now() : true;

  if (!record || record.usedAt || isExpired) {
    throw createHttpError(400, "VALIDATION_ERROR", "El enlace ha caducado o ya se ha usado.");
  }

  return record;
}

// Restablece la contraseña con un token válido y revoca todas las sesiones.
export async function resetPassword(prisma, body) {
  const password = validateNewPassword(body?.password);
  const record = await findValidResetToken(prisma, body?.token);
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: record.userId } });

    if (!user) throw createHttpError(400, "VALIDATION_ERROR", "El enlace ha caducado o ya se ha usado.");

    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, sessionVersion: (user.sessionVersion ?? 0) + 1 },
    });
    await tx.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
  });

  return { reset: true };
}
