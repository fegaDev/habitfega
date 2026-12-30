import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { changePassword, deleteAccount, revokeAllSessions } from "../services/accountService.js";
import { getUserById, loginUser, registerUser } from "../services/authService.js";
import { requestPasswordReset, resetPassword } from "../services/passwordResetService.js";
import { clearAuthCookie, setAuthCookie } from "../services/tokenService.js";

// Crea las rutas de registro, acceso, recuperación y gestión de la cuenta.
export function createAuthRouter(prisma, rateLimiter = (request, response, next) => next()) {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  // Registra una cuenta nueva y devuelve sus datos junto a un token.
  async function handleRegister(request, response, next) {
    try {
      const result = await registerUser(prisma, request.body);
      setAuthCookie(response, result.token);
      response.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  // Autentica una cuenta existente y devuelve sus datos junto a un token.
  async function handleLogin(request, response, next) {
    try {
      const result = await loginUser(prisma, request.body);
      setAuthCookie(response, result.token);
      response.json(result);
    } catch (error) {
      next(error);
    }
  }

  // Devuelve los datos públicos de la cuenta del token recibido.
  async function handleMe(request, response, next) {
    try {
      const user = await getUserById(prisma, request.userId);
      response.json({ user });
    } catch (error) {
      next(error);
    }
  }

  // Solicita el enlace de restablecimiento sin revelar si el correo existe.
  async function handleForgotPassword(request, response, next) {
    try {
      await requestPasswordReset(prisma, request.body);
      response.json({ requested: true });
    } catch (error) {
      next(error);
    }
  }

  // Restablece la contraseña con un token válido de un solo uso.
  async function handleResetPassword(request, response, next) {
    try {
      await resetPassword(prisma, request.body);
      response.json({ reset: true });
    } catch (error) {
      next(error);
    }
  }

  // Cambia la contraseña de la cuenta y renueva la cookie de la sesión actual.
  async function handleChangePassword(request, response, next) {
    try {
      const { user, token } = await changePassword(prisma, request.userId, request.body);
      setAuthCookie(response, token);
      response.json({ user });
    } catch (error) {
      next(error);
    }
  }

  // Revoca todas las sesiones incrementando la versión y cierra la actual.
  async function handleLogoutAll(request, response, next) {
    try {
      await revokeAllSessions(prisma, request.userId);
      clearAuthCookie(response);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  // Elimina la cuenta autenticada y todos sus datos en cascada.
  async function handleDeleteAccount(request, response, next) {
    try {
      await deleteAccount(prisma, request.userId, request.body);
      clearAuthCookie(response);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  // Cierra la sesión borrando la cookie HttpOnly actual.
  function handleLogout(request, response) {
    clearAuthCookie(response);
    response.status(204).end();
  }

  router.post("/register", rateLimiter, handleRegister);
  router.post("/login", rateLimiter, handleLogin);
  router.post("/logout", handleLogout);
  router.post("/forgot-password", rateLimiter, handleForgotPassword);
  router.post("/reset-password", rateLimiter, handleResetPassword);
  router.get("/me", requireAuth, handleMe);
  router.put("/password", requireAuth, handleChangePassword);
  router.post("/logout-all", requireAuth, handleLogoutAll);
  router.delete("/account", requireAuth, handleDeleteAccount);

  return router;
}
