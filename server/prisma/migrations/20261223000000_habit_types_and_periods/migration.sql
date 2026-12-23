-- Tipo de hábito: cuantificable (por defecto) o binario de sí/no.
ALTER TABLE "Habit" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'quantifiable';
