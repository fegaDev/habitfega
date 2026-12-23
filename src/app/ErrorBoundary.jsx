import { Component } from "react";

import { AlertTriangle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

// Captura errores de renderizado y muestra una pantalla de recuperación en lugar de una página en blanco.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  // Activa la pantalla de respaldo cuando un componente hijo lanza un error.
  static getDerivedStateFromError() {
    return { hasError: true };
  }

  // Registra el error en consola para poder diagnosticarlo.
  componentDidCatch(error, info) {
    console.error("Error no controlado en la interfaz:", error, info);
  }

  // Recarga la aplicación para volver a intentar montar la interfaz.
  handleReload() {
    window.location.reload();
  }

  // Renderiza la interfaz normal o la pantalla de error según el estado.
  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <section className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6 text-center shadow-sm" role="alert">
          <AlertTriangle className="mx-auto size-8 text-destructive" aria-hidden="true" />
          <h1 className="text-xl font-bold">Algo ha salido mal</h1>
          <p className="text-sm text-muted-foreground">
            Ha ocurrido un error inesperado. Tus datos locales siguen guardados en este dispositivo.
          </p>
          <Button type="button" onClick={this.handleReload}>
            <RefreshCw />
            Recargar la aplicación
          </Button>
        </section>
      </main>
    );
  }
}
