import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./remindersApi", () => ({
  registerPushSubscription: vi.fn(),
  deletePushSubscription: vi.fn(),
}));

import { deletePushSubscription, registerPushSubscription } from "./remindersApi";
import {
  disablePushNotifications,
  enablePushNotifications,
  getNotificationPermission,
  isPushConfigured,
  isPushSupported,
  syncExistingPushSubscription,
  urlBase64ToUint8Array,
} from "./pushService";

const VAPID_PUBLIC_KEY = "AQIDBA";

// Crea una suscripción push falsa con la superficie usada por el servicio.
function createFakeSubscription(endpoint = "https://push.example.com/device-1") {
  return {
    endpoint,
    toJSON: () => ({ endpoint, keys: { p256dh: "p256dh-key", auth: "auth-key" } }),
    unsubscribe: vi.fn(async () => true),
  };
}

// Instala APIs de navegador simuladas para probar permiso, suscripción y baja.
function setupPushBrowser({ permission = "default", existing = null, created = createFakeSubscription() } = {}) {
  let activeSubscription = existing;
  const pushManager = {
    getSubscription: vi.fn(async () => activeSubscription),
    subscribe: vi.fn(async () => {
      activeSubscription = created;
      return created;
    }),
  };
  const registration = { pushManager };
  const notification = {
    permission,
    requestPermission: vi.fn(async () => {
      notification.permission = "granted";
      return "granted";
    }),
  };

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => ({ ...registration, active: true }) },
  });
  Object.defineProperty(window, "PushManager", { configurable: true, value: function PushManager() {} });
  Object.defineProperty(window, "Notification", { configurable: true, value: notification });

  return { registration, pushManager, created, notification };
}

// Limpia APIs simuladas, variables de entorno y mocks entre pruebas.
function cleanupPushBrowser() {
  delete navigator.serviceWorker;
  delete window.PushManager;
  delete window.Notification;
  vi.unstubAllEnvs();
}

beforeEach(() => {
  vi.clearAllMocks();
  registerPushSubscription.mockResolvedValue({});
  deletePushSubscription.mockResolvedValue(null);
});

afterEach(() => {
  cleanupPushBrowser();
});

describe("servicio Web Push del navegador", () => {
  // La baja no debe esperar indefinidamente al worker en desarrollo.
  it("permite cerrar sesión sin un worker registrado", async () => {
    setupPushBrowser();
    navigator.serviceWorker.getRegistration = async () => undefined;
    await disablePushNotifications();
    expect(deletePushSubscription).not.toHaveBeenCalled();
  });
  // Comprueba la conversión de una clave VAPID base64 URL segura a bytes.
  it("convierte claves base64 URL seguras en bytes", () => {
    expect([...urlBase64ToUint8Array("AQIDBA")]).toEqual([1, 2, 3, 4]);
    expect([...urlBase64ToUint8Array("-_8")]).toEqual([251, 255]);
  });

  // Verifica el comportamiento cuando el navegador no soporta Push API.
  it("informa de que el navegador no admite notificaciones push", async () => {
    expect(isPushSupported()).toBe(false);
    expect(getNotificationPermission()).toBe("unsupported");
    await expect(enablePushNotifications()).rejects.toThrow("no admite notificaciones push");
  });

  // Verifica que sin clave VAPID no se solicita permiso ni se crea suscripción.
  it("exige una clave VAPID configurada antes de activar", async () => {
    const { notification, pushManager } = setupPushBrowser();
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "");

    expect(isPushConfigured()).toBe(false);
    await expect(enablePushNotifications()).rejects.toThrow("no están configurados");
    expect(notification.requestPermission).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  // Comprueba la suscripción con permiso concedido y el registro en la API.
  it("solicita permiso, se suscribe con la clave VAPID y registra la suscripción", async () => {
    const { notification, pushManager, created } = setupPushBrowser();
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", VAPID_PUBLIC_KEY);

    const result = await enablePushNotifications();

    expect(result).toEqual({ endpoint: created.endpoint });
    expect(notification.requestPermission).toHaveBeenCalledTimes(1);
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3, 4]),
    });
    expect(registerPushSubscription).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: created.endpoint,
        p256dh: "p256dh-key",
        auth: "auth-key",
        timeZone: expect.any(String),
      }),
    );
  });

  // Verifica que un permiso denegado impide crear la suscripción.
  it("muestra un error claro si el permiso está bloqueado", async () => {
    const { notification, pushManager } = setupPushBrowser();
    notification.requestPermission = vi.fn(async () => "denied");
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", VAPID_PUBLIC_KEY);

    await expect(enablePushNotifications()).rejects.toThrow("ha bloqueado las notificaciones");
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(registerPushSubscription).not.toHaveBeenCalled();
  });

  // Comprueba la baja en la API y en el navegador.
  it("elimina la suscripción de la API y del navegador al desactivar", async () => {
    const existing = createFakeSubscription();
    setupPushBrowser({ existing, permission: "granted" });

    await disablePushNotifications();

    expect(deletePushSubscription).toHaveBeenCalledWith(existing.endpoint);
    expect(existing.unsubscribe).toHaveBeenCalledTimes(1);
  });

  // Verifica que la suscripción del navegador se da de baja aunque falle la API.
  it("desuscribe el navegador aunque falle la eliminación en la API", async () => {
    const existing = createFakeSubscription();
    setupPushBrowser({ existing, permission: "granted" });
    deletePushSubscription.mockRejectedValueOnce(new Error("Fallo de red"));

    await expect(disablePushNotifications()).rejects.toThrow("Fallo de red");
    expect(existing.unsubscribe).toHaveBeenCalledTimes(1);
  });

  // Comprueba que una suscripción existente se vuelve a registrar para la cuenta actual.
  it("sincroniza una suscripción existente solo con permiso concedido", async () => {
    const existing = createFakeSubscription();
    setupPushBrowser({ existing, permission: "default" });

    expect(await syncExistingPushSubscription()).toBe(false);
    expect(registerPushSubscription).not.toHaveBeenCalled();

    window.Notification.permission = "granted";
    expect(await syncExistingPushSubscription()).toBe(true);
    expect(registerPushSubscription).toHaveBeenCalledWith(
      expect.objectContaining({ endpoint: existing.endpoint, p256dh: "p256dh-key", auth: "auth-key" }),
    );
  });
});
