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

// Extrae el contenido del JWT o lanza un 401 si la firma o la caducidad no son válidas.
function readTokenPayload(token) {
  try {
    return verifyToken(token);
  } catch {
    throw createHttpError(401, "UNAUTHORIZED", "El token no es válido o ha caducado.");
  }
}

// Comprueba que la cuenta existe y que la versión de sesión del token sigue vigente.
async function assertActiveSession(prisma, payload) {
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  const isCurrentSession = user && (user.sessionVersion ?? 0) === (payload.sv ?? 0);

  if (!isCurrentSession) {
    throw createHttpError(401, "UNAUTHORIZED", "La sesión ha caducado. Vuelve a iniciar sesión.");
  }

  return user;
}

// Crea el middleware que exige un JWT válido y una sesión vigente en la base.
export function createRequireAuth(prisma) {
  // Rechaza la petición sin token válido o con una sesión revocada.
  return async function requireAuth(request, response, next) {
    const token = getBearerToken(request) ?? getCookieToken(request);

    if (!token) {
      return next(createHttpError(401, "UNAUTHORIZED", "Falta el token de acceso."));
    }

    try {
      const payload = readTokenPayload(token);
      const user = await assertActiveSession(prisma, payload);
      request.userId = user.id;
      request.userEmail = user.email;

      return next();
    } catch (error) {
      return next(error);
    }
  };
}
