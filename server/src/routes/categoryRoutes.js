import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { createCategory, deleteCategory, listCategories, updateCategory } from "../services/categoryService.js";

// Crea las rutas protegidas de categorías personalizadas.
export function createCategoryRouter(prisma) {
  const router = Router();
  router.use(createRequireAuth(prisma));

  // Lista las categorías personalizadas propias.
  async function handleList(request, response, next) {
    try {
      const categories = await listCategories(prisma, request.userId);
      response.json(categories);
    } catch (error) {
      next(error);
    }
  }

  // Crea una categoría personalizada para la cuenta autenticada.
  async function handleCreate(request, response, next) {
    try {
      const category = await createCategory(prisma, request.userId, request.body);
      response.status(201).json(category);
    } catch (error) {
      next(error);
    }
  }

  // Actualiza el nombre o el icono de una categoría propia.
  async function handleUpdate(request, response, next) {
    try {
      const category = await updateCategory(prisma, request.userId, request.params.id, request.body);
      response.json(category);
    } catch (error) {
      next(error);
    }
  }

  // Elimina una categoría propia si ningún hábito la utiliza.
  async function handleDelete(request, response, next) {
    try {
      await deleteCategory(prisma, request.userId, request.params.id);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  router.get("/", handleList);
  router.post("/", handleCreate);
  router.put("/:id", handleUpdate);
  router.delete("/:id", handleDelete);

  return router;
}
