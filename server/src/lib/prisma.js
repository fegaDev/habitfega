import { PrismaClient } from "@prisma/client";

const TRANSIENT_DB_ERROR_CODES = new Set(["P1001", "P1008", "P1011", "P1017"]);
const RETRY_DELAY_MS = 300;

let prismaInstance = null;

// Indica si un error de Prisma es una caída transitoria de conexión del pooler.
export function isTransientDbError(error) {
  const code = error?.errorCode || error?.code;

  if (TRANSIENT_DB_ERROR_CODES.has(code)) return true;

  return typeof error?.message === "string" && error.message.includes("Can't reach database server");
}

// Indica si un error impide conectar con la base, sea transitorio o de configuración.
export function isDatabaseUnavailableError(error) {
  if (isTransientDbError(error)) return true;
  if (error?.name === "PrismaClientInitializationError") return true;

  return (
    typeof error?.message === "string" &&
    /can't reach database server|error querying the database|enotfound|tenant\/user .* not found/i.test(error.message)
  );
}

// Reintenta una operación una vez solo si la conexión falló de forma transitoria.
export async function withTransientRetry(operation) {
  try {
    return await operation();
  } catch (error) {
    if (!isTransientDbError(error)) throw error;

    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));

    return operation();
  }
}

// Crea el cliente de Prisma con reintento automático ante conexiones caídas.
function createPrismaClient() {
  return new PrismaClient().$extends({
    query: {
      // Aplica el reintento transitorio a toda operación de Prisma.
      $allOperations({ args, query }) {
        return withTransientRetry(() => query(args));
      },
    },
  });
}

// Devuelve el cliente único de Prisma, creándolo solo cuando se necesita.
export function getPrismaClient() {
  if (!prismaInstance) prismaInstance = createPrismaClient();

  return prismaInstance;
}

// Cierra el cliente de Prisma si ya fue creado.
export function disconnectPrisma() {
  return prismaInstance ? prismaInstance.$disconnect() : Promise.resolve();
}
