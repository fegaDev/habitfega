import { createApp } from "../../src/app.js";

// Arranca la aplicación con la base falsa en un puerto efímero para las pruebas.
export async function startTestServer(prisma, options = {}) {
  const server = createApp({ prisma, ...options }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  return { server, baseUrl: `http://127.0.0.1:${server.address().port}` };
}

// Cierra el servidor de pruebas y espera a que termine de escuchar.
export function closeTestServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

// Realiza una petición JSON a la API de pruebas y devuelve estado y cuerpo.
export async function requestJson(baseUrl, path, { method = "GET", body, token, cookie, headers: extraHeaders } = {}) {
  const headers = { ...extraHeaders };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const responseText = await response.text();

  return { status: response.status, body: responseText ? JSON.parse(responseText) : null, headers: response.headers };
}

// Registra una usuaria de prueba y devuelve su respuesta con token.
export function registerTestUser(baseUrl, email) {
  return requestJson(baseUrl, "/api/v1/auth/register", {
    method: "POST",
    body: { email, password: "password123", name: "Prueba" },
  });
}
