import { TOKEN_COOKIE_NAME, verifyToken } from "../services/tokenService.js";
import { createHttpError } from "../utils/httpError.js";

// Extrae el token Bearer de la cabecera de autorización, o null si no viene.
function getBearerToken(request) {
  const [scheme, token] = (request.headers.authorization ?? "").split(" ");

  return scheme === "Bearer" && token ? token : null;
}

// Extrae el token de la cookie HttpOnly de sesión, o null si no viene.
function getCookieToken(request) {
  const cookiePairs = (request.headers.cookie ?? "").split(";");

  for (const pair of cookiePairs) {
    const [name, ...valueParts] = pair.trim().split("=");
    if (name === TOKEN_COOKIE_NAME) return decodeURIComponent(valueParts.join("="));
  }

  return null;
}

// Crea el middleware que exige un JWT válido y deja el usuario en la petición.
export function createRequireAuth() {
  // Rechaza la petición sin token válido o continúa con el usuario identificado.
  return function requireAuth(request, response, next) {
    const token = getBearerToken(request) ?? getCookieToken(request);

    if (!token) {
      return next(createHttpError(401, "UNAUTHORIZED", "Falta el token de acceso."));
    }

    try {
      const payload = verifyToken(token);
      request.userId = payload.sub;
      request.userEmail = payload.email;

      return next();
    } catch {
      return next(createHttpError(401, "UNAUTHORIZED", "El token no es válido o ha caducado."));
    }
  };
}
