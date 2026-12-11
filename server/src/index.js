import "dotenv/config";

import { createApp } from "./app.js";
import { disconnectPrisma } from "./lib/prisma.js";

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";

// Cierra el servidor HTTP y el cliente de Prisma al recibir una señal de apagado.
async function shutdown(server) {
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL no está definida: el servidor arranca, pero las rutas de datos necesitan la base de datos.");
}

const server = createApp().listen(port, host, () => {
  console.log(`HabitFlow API escuchando en http://${host}:${port}`);
});

process.on("SIGINT", () => shutdown(server));
process.on("SIGTERM", () => shutdown(server));
