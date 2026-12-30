import jwt from "jsonwebtoken";

import { createHttpError } from "../utils/httpError.js";

const TOKEN_EXPIRES_IN = "7d";
const TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// Nombre de la cookie HttpOnly que transporta la sesión en el navegador.
export const TOKEN_COOKIE_NAME = "habitflow_token";

// Lee el secreto JWT del entorno y falla de forma segura si no está configurado.
function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw createHttpError(500, "SERVER_MISCONFIGURED", "El servidor no tiene configurado JWT_SECRET.");
  }

  return process.env.JWT_SECRET;
}

// Emite un JWT de sesión con la versión de sesión actual de la persona usuaria.
export function signToken(user) {
  return jwt.sign({ email: user.email, sv: user.sessionVersion ?? 0 }, getJwtSecret(), {
    subject: user.id,
    expiresIn: TOKEN_EXPIRES_IN,
  });
}

// Verifica un JWT y devuelve su contenido si la firma y la caducidad son válidas.
export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

// Devuelve el modo SameSite configurado, con un valor seguro según el entorno.
function getSameSiteMode() {
  const configured = process.env.AUTH_COOKIE_SAME_SITE?.toLowerCase();
  if (["lax", "strict", "none"].includes(configured)) return configured;

  // En producción el frontend y la API viven en dominios distintos (Vercel + Render).
  return process.env.NODE_ENV === "production" ? "none" : "lax";
}

// Devuelve las opciones seguras de la cookie de sesión para este entorno.
function getAuthCookieOptions() {
  const sameSite = getSameSiteMode();

  return {
    httpOnly: true,
    sameSite,
    path: "/",
    maxAge: TOKEN_MAX_AGE_MS,
    secure: sameSite === "none" || process.env.NODE_ENV === "production",
  };
}

// Guarda un token de sesión ya firmado en una cookie HttpOnly no accesible por JavaScript.
export function setAuthCookie(response, token) {
  response.cookie(TOKEN_COOKIE_NAME, token, getAuthCookieOptions());
}

// Borra la cookie de sesión al cerrar la sesión.
export function clearAuthCookie(response) {
  response.cookie(TOKEN_COOKIE_NAME, "", { ...getAuthCookieOptions(), maxAge: 0 });
}
