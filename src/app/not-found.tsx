import { ReconnectScreen } from "@/components/status-screens";

// Una ruta desconocida (p. ej. /guest sin sitio) tampoco trae contexto utilizable.
export default function NotFound() {
  return <ReconnectScreen />;
}
