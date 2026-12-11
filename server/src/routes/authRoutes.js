import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { getUserById, loginUser, registerUser } from "../services/authService.js";
import { clearAuthCookie, setAuthCookie } from "../services/tokenService.js";

// Crea las rutas públicas de registro y acceso, y la protegida de perfil actual.
export function createAuthRouter(prisma) {
  const router = Router();

  // Registra una cuenta nueva y devuelve sus datos junto a un token.
  async function handleRegister(request, response, next) {
    try {
      const result = await registerUser(prisma, request.body);
      setAuthCookie(response, result.user);
      response.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  // Autentica una cuenta existente y devuelve sus datos junto a un token.
  async function handleLogin(request, response, next) {
    try {
      const result = await loginUser(prisma, request.body);
      setAuthCookie(response, result.user);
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

  // Cierra la sesión borrando la cookie HttpOnly actual.
  function handleLogout(request, response) {
    clearAuthCookie(response);
    response.status(204).end();
  }

  router.post("/register", handleRegister);
  router.post("/login", handleLogin);
  router.post("/logout", handleLogout);
  router.get("/me", createRequireAuth(), handleMe);

  return router;
}
