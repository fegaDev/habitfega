// Crea un error con código HTTP y código de dominio para la respuesta JSON.
export function createHttpError(statusCode, code, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;

  return error;
}
