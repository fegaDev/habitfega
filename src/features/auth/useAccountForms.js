import { useState } from "react";

import { useAuth } from "./useAuth";

const MIN_PASSWORD_LENGTH = 8;

// Gestiona el formulario de cambio de contraseña con sus validaciones y mensajes.
export function useChangePasswordForm() {
  const { changePassword } = useAuth();
  const [fields, setFields] = useState({ currentPassword: "", newPassword: "", confirmation: "" });
  const [feedback, setFeedback] = useState({ error: "", success: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Actualiza un campo concreto del formulario de contraseña.
  function updateField(name) {
    return (event) => setFields((previous) => ({ ...previous, [name]: event.target.value }));
  }

  // Valida la coincidencia y envía el cambio de contraseña al servidor.
  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback({ error: "", success: "" });
    if (fields.newPassword.length < MIN_PASSWORD_LENGTH) {
      setFeedback({ error: `La contraseña nueva debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`, success: "" });
      return;
    }
    if (fields.newPassword !== fields.confirmation) {
      setFeedback({ error: "Las contraseñas nuevas no coinciden.", success: "" });
      return;
    }
    setIsSubmitting(true);
    try {
      await changePassword({ currentPassword: fields.currentPassword, newPassword: fields.newPassword });
      setFields({ currentPassword: "", newPassword: "", confirmation: "" });
      setFeedback({ error: "", success: "Contraseña actualizada. Las demás sesiones se han cerrado." });
    } catch (error) {
      setFeedback({ error: error.message ?? "No se ha podido cambiar la contraseña.", success: "" });
    } finally {
      setIsSubmitting(false);
    }
  }

  return { fields, feedback, isSubmitting, updateField, handleSubmit };
}

// Gestiona los campos y el estado del borrado de cuenta con confirmación escrita.
export function useDeleteAccountForm() {
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const canDelete = Boolean(password) && confirmation === "ELIMINAR";

  // Ejecuta el borrado en el servidor y cierra el diálogo si tiene éxito.
  async function handleDelete(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await deleteAccount({ password, confirmation });
      setIsOpen(false);
    } catch (error) {
      setErrorMessage(error.message ?? "No se ha podido eliminar la cuenta.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return {
    password,
    confirmation,
    errorMessage,
    isOpen,
    isSubmitting,
    canDelete,
    setPassword,
    setConfirmation,
    setIsOpen,
    handleDelete,
  };
}
