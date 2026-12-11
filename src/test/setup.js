import "@testing-library/jest-dom/vitest";

// jsdom no implementa ResizeObserver, necesario para el gráfico responsive de Recharts.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    // Acepta la observación sin hacer nada en el entorno de prueba.
    observe() {}

    // Acepta dejar de observar sin hacer nada en el entorno de prueba.
    unobserve() {}

    // Acepta desconectar sin hacer nada en el entorno de prueba.
    disconnect() {}
  };
}
