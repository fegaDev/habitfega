import { createHttpError } from "../utils/httpError.js";
import { normalizeCustomCategoryInput } from "../validation/resourceValidation.js";

// Lista las categorías personalizadas propias ordenadas por creación.
export async function listCategories(prisma, userId) {
  return prisma.customCategory.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
}

// Crea una categoría personalizada propia si su nombre no está duplicado.
export async function createCategory(prisma, userId, body) {
  const data = normalizeCustomCategoryInput(body);
  const existingCategory = await prisma.customCategory.findFirst({
    where: { userId, name: data.name },
  });

  if (existingCategory) {
    throw createHttpError(409, "CONFLICT", "Ya tienes una categoría con ese nombre.");
  }

  return prisma.customCategory.create({ data: { ...data, userId } });
}

// Actualiza el nombre o el icono de una categoría propia ya existente.
export async function updateCategory(prisma, userId, categoryId, body) {
  const data = normalizeCustomCategoryInput({ ...body, id: categoryId });
  const existingCategory = await prisma.customCategory.findFirst({ where: { id: categoryId, userId } });

  if (!existingCategory) throw createHttpError(404, "NOT_FOUND", "La categoría solicitada no existe.");

  const duplicateCategory = await prisma.customCategory.findFirst({ where: { userId, name: data.name } });
  if (duplicateCategory && duplicateCategory.id !== categoryId) {
    throw createHttpError(409, "CONFLICT", "Ya tienes una categoría con ese nombre.");
  }

  return prisma.customCategory.update({ where: { id: categoryId }, data: { name: data.name, icon: data.icon } });
}

// Elimina una categoría propia solo si ningún hábito la está utilizando.
export async function deleteCategory(prisma, userId, categoryId) {
  const category = await prisma.customCategory.findFirst({ where: { id: categoryId, userId } });

  if (!category) throw createHttpError(404, "NOT_FOUND", "La categoría solicitada no existe.");

  const usageCount = await prisma.habit.count({ where: { userId, category: categoryId } });
  if (usageCount > 0) {
    throw createHttpError(409, "CONFLICT", "Primero cambia la categoría de los hábitos que la usan.");
  }

  await prisma.customCategory.delete({ where: { id: categoryId } });
}
