const RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_APP_URL = "http://localhost:5173";
const DEFAULT_FROM_EMAIL = "HabitFlow <onboarding@resend.dev>";

// Devuelve la URL pública de la app para construir enlaces en los correos.
export function getAppUrl() {
  const configured = process.env.APP_URL ?? process.env.CLIENT_ORIGIN?.split(",")[0];

  return (configured ?? DEFAULT_APP_URL).trim().replace(/\/$/, "");
}

// Envía un correo con Resend o lo registra en consola si no hay clave configurada.
async function sendEmail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.info(`[email:dev] Para: ${to} | ${subject}\n${text}`);
    return { sent: false };
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? DEFAULT_FROM_EMAIL,
      to: [to],
      subject,
      text,
    }),
  });

  if (!response.ok) throw new Error("No se ha podido enviar el correo.");

  return { sent: true };
}

// Envía el enlace de restablecimiento de contraseña a la persona usuaria.
export function sendPasswordResetEmail({ to, resetUrl }) {
  return sendEmail({
    to,
    subject: "Restablece tu contraseña de HabitFlow",
    text: [
      "Abre este enlace para elegir una contraseña nueva (caduca en 1 hora):",
      resetUrl,
      "",
      "Si no lo has solicitado, ignora este correo.",
    ].join("\n"),
  });
}
