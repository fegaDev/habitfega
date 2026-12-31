import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/features/auth/AuthProvider";
import { HabitProvider } from "@/features/habits/HabitProvider";
import { saveHabitState } from "@/services/storage/habitRepository";

import { ReminderSettings } from "./ReminderSettings";

const TEST_USER = { id: "user-1", email: "alex@example.com", displayName: "Alex" };

// Crea una respuesta fetch falsa compatible con apiFetch.
function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

// Prepara un hábito activo en el almacenamiento local para las pruebas.
function seedHabits() {
  saveHabitState({
    version: 3,
    habits: [
      {
        id: "habit-1",
        name: "Beber agua",
        type: "quantifiable",
        targetValue: 8,
        unit: "vasos",
        category: "health",
        frequency: "daily",
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        archived: false,
        createdAt: "2026-12-01",
      },
    ],
    entries: [],
  });
}

// Construye un fetch simulado para sesión, recordatorios y suscripciones push.
function createFetchMock({ reminderList = [], user = TEST_USER } = {}) {
  const state = { reminders: [...reminderList] };

  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method ?? "GET";
    const body = options.body ? JSON.parse(options.body) : undefined;

    if (url.endsWith("/auth/me")) return user ? jsonResponse({ user }) : jsonResponse({ error: { message: "Sin sesión." } }, 401);
    if (url.endsWith("/reminders") && method === "GET") return jsonResponse(state.reminders);
    if (url.includes("/reminders/") && method === "PUT") {
      const habitId = url.split("/reminders/")[1];
      const saved = { habitId, ...body, lastSentDate: null };
      state.reminders = [...state.reminders.filter((item) => item.habitId !== habitId), saved];
      return jsonResponse(saved);
    }
    if (url.endsWith("/push/subscriptions") && method === "POST") return jsonResponse({ id: "push-1", ...body }, 201);
    if (url.endsWith("/push/subscriptions") && method === "DELETE") return jsonResponse(null, 204);

    return jsonResponse({ error: { code: "NOT_FOUND", message: "No encontrado." } }, 404);
  });

  return { fetchMock, state };
}

// Renderiza la tarjeta de recordatorios con los proveedores necesarios.
function renderReminderSettings() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <HabitProvider>
          <ReminderSettings />
        </HabitProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

// Instala APIs de navegador simuladas para activar notificaciones push.
function setupPushEnvironment() {
  const subscription = {
    endpoint: "https://push.example.com/device-tests",
    toJSON: () => ({ endpoint: "https://push.example.com/device-tests", keys: { p256dh: "p256dh-test", auth: "auth-test" } }),
    unsubscribe: vi.fn(async () => true),
  };
  let activeSubscription = null;
  const pushManager = {
    getSubscription: vi.fn(async () => activeSubscription),
    subscribe: vi.fn(async () => {
      activeSubscription = subscription;
      return subscription;
    }),
  };
  const notification = {
    permission: "default",
    requestPermission: vi.fn(async () => {
      notification.permission = "granted";
      return "granted";
    }),
  };

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => ({ pushManager, active: true }) },
  });
  Object.defineProperty(window, "PushManager", { configurable: true, value: function PushManager() {} });
  Object.defineProperty(window, "Notification", { configurable: true, value: notification });

  return { subscription, pushManager, notification };
}

beforeEach(() => {
  localStorage.clear();
  seedHabits();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete navigator.serviceWorker;
  delete window.PushManager;
  delete window.Notification;
});

describe("tarjeta de recordatorios", () => {
  // Verifica que sin sesión se invita a iniciar sesión sin llamar a la API de recordatorios.
  it("pide iniciar sesión cuando no hay cuenta", async () => {
    const { fetchMock } = createFetchMock({ user: null });
    vi.stubGlobal("fetch", fetchMock);

    renderReminderSettings();

    expect(await screen.findByText(/Inicia sesión para activar recordatorios push/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/login");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // Verifica la edición y el guardado de un recordatorio por hábito.
  it("permite activar un hábito, elegir la hora y guardar el recordatorio", async () => {
    const { fetchMock } = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);
    renderReminderSettings();

    const enabledCheckbox = await screen.findByLabelText("Recordar Beber agua");
    const saveButton = screen.getByRole("button", { name: /guardar recordatorios/i });
    expect(saveButton).toBeDisabled();

    fireEvent.click(enabledCheckbox);
    expect(enabledCheckbox).toBeChecked();
    fireEvent.change(screen.getByLabelText("Hora para Beber agua"), { target: { value: "20:15" } });
    expect(saveButton).toBeEnabled();
    fireEvent.click(saveButton);

    expect(await screen.findByRole("status")).toHaveTextContent("Recordatorio guardado correctamente.");
    const putCall = fetchMock.mock.calls.find(([, options]) => options?.method === "PUT");
    expect(putCall[0]).toMatch(/\/reminders\/habit-1$/);
    expect(JSON.parse(putCall[1].body)).toEqual({ enabled: true, time: "20:15" });
  });

  // Verifica la carga de un recordatorio existente y su desactivación.
  it("carga un recordatorio existente y permite desactivarlo", async () => {
    const { fetchMock } = createFetchMock({
      reminderList: [{ habitId: "habit-1", enabled: true, time: "07:30", lastSentDate: null }],
    });
    vi.stubGlobal("fetch", fetchMock);
    renderReminderSettings();

    const enabledCheckbox = await screen.findByLabelText("Recordar Beber agua");
    const timeInput = screen.getByLabelText("Hora para Beber agua");
    await waitFor(() => expect(enabledCheckbox).toBeChecked());
    expect(timeInput).toHaveValue("07:30");

    fireEvent.click(enabledCheckbox);
    fireEvent.click(screen.getByRole("button", { name: /guardar recordatorios/i }));

    expect(await screen.findByRole("status")).toHaveTextContent("Recordatorio guardado correctamente.");
    const putCall = fetchMock.mock.calls.find(([, options]) => options?.method === "PUT");
    expect(JSON.parse(putCall[1].body)).toEqual({ enabled: false, time: "07:30" });
  });

  // Verifica la activación y desactivación de notificaciones en el dispositivo.
  it("activa y desactiva los recordatorios push del dispositivo", async () => {
    const { fetchMock } = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "AQIDBA");
    const { subscription } = setupPushEnvironment();
    renderReminderSettings();

    const enableButton = await screen.findByRole("button", { name: "Activar recordatorios en este dispositivo" });
    fireEvent.click(enableButton);

    expect(await screen.findByText("Recordatorios activados en este dispositivo.")).toBeInTheDocument();
    const postCall = fetchMock.mock.calls.find(([, options]) => options?.method === "POST");
    expect(postCall[0]).toMatch(/\/push\/subscriptions$/);
    expect(JSON.parse(postCall[1].body)).toEqual(
      expect.objectContaining({ endpoint: subscription.endpoint, p256dh: "p256dh-test", auth: "auth-test" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Desactivar en este dispositivo" }));
    expect(await screen.findByText("Recordatorios desactivados en este dispositivo.")).toBeInTheDocument();
    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === "DELETE")).toBe(true);
  });
});
