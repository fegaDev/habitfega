import { createHttpError } from "../utils/httpError.js";
import { hashPassword, verifyPassword } from "./passwordService.js";
import { signToken } from "./tokenService.js";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
export const DELETE_ACCOUNT_CONFIRMATION = "ELIMINAR";

// Valida la longitud de una contraseña nueva sin devolverla en mensajes.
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

// Busca la cuenta y verifica la contraseña actual antes de operaciones sensibles.
async function verifyCurrentPassword(prisma, userId, currentPassword) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) throw createHttpError(401, "UNAUTHORIZED", "La cuenta ya no existe.");

  const isPasswordValid =
    typeof currentPassword === "string" && (await verifyPassword(currentPassword, user.passwordHash));

  if (!isPasswordValid) {
    throw createHttpError(400, "VALIDATION_ERROR", "La contraseña actual no es correcta.");
  }

  return user;
}

// Devuelve solo los datos públicos de una persona usuaria.
function toPublicUser(user) {
  return { id: user.id, email: user.email, displayName: user.displayName };
}

// Cambia la contraseña, incrementa la versión de sesión y firma un token nuevo.
export async function changePassword(prisma, userId, body) {
  const user = await verifyCurrentPassword(prisma, userId, body?.currentPassword);
  const newPassword = validateNewPassword(body?.newPassword);
  const passwordHash = await hashPassword(newPassword);

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, sessionVersion: (user.sessionVersion ?? 0) + 1 },
  });

  return { user: toPublicUser(updatedUser), token: signToken(updatedUser) };
}

// Incrementa la versión de sesión para revocar todos los tokens emitidos.
export async function revokeAllSessions(prisma, userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) throw createHttpError(401, "UNAUTHORIZED", "La cuenta ya no existe.");

  await prisma.user.update({
    where: { id: user.id },
    data: { sessionVersion: (user.sessionVersion ?? 0) + 1 },
  });
  await prisma.pushSubscription.deleteMany({ where: { userId: user.id } });
}

// Elimina la cuenta tras verificar contraseña y confirmación explícita.
export async function deleteAccount(prisma, userId, body) {
  const user = await verifyCurrentPassword(prisma, userId, body?.password);

  if (body?.confirmation !== DELETE_ACCOUNT_CONFIRMATION) {
    throw createHttpError(400, "VALIDATION_ERROR", `Escribe ${DELETE_ACCOUNT_CONFIRMATION} para confirmar la eliminación.`);
  }

  await prisma.user.delete({ where: { id: user.id } });

  return { deleted: true };
}
