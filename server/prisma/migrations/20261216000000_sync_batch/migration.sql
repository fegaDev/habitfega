-- Añade versiones por usuario y por entidad para sincronización incremental.
ALTER TABLE "User" ADD COLUMN "syncVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Habit" ADD COLUMN "syncVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Entry" ADD COLUMN "syncVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "CustomCategory" ADD COLUMN "syncVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "UserPreference" ADD COLUMN "syncVersion" INTEGER NOT NULL DEFAULT 0;

-- Índices para consultar solo lo cambiado desde una versión concreta.
CREATE INDEX "Habit_userId_syncVersion_idx" ON "Habit"("userId", "syncVersion");
CREATE INDEX "Entry_habitId_syncVersion_idx" ON "Entry"("habitId", "syncVersion");
CREATE INDEX "CustomCategory_userId_syncVersion_idx" ON "CustomCategory"("userId", "syncVersion");

-- Marcas de borrado para replicar eliminaciones entre dispositivos.
CREATE TABLE "Tombstone" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "syncVersion" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tombstone_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Tombstone_userId_entityType_entityId_key"
    ON "Tombstone"("userId", "entityType", "entityId");
CREATE INDEX "Tombstone_userId_syncVersion_idx" ON "Tombstone"("userId", "syncVersion");

ALTER TABLE "Tombstone" ADD CONSTRAINT "Tombstone_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
